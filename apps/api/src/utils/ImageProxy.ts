import dns from 'dns/promises';
import net from 'net';
import { appConfig } from '@/config';

export interface ProxiedImageResult {
  buffer: Buffer;
  contentType: string;
}

export class ImageProxy {
  private readonly allowedHosts: string[];
  private readonly allowedContentTypes = new Set([
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp',
    'image/gif',
    'image/avif',
  ]);
  private readonly maxBytes = 5 * 1024 * 1024;
  private readonly timeoutMs = 5000;

  constructor(allowedHosts: string[] = appConfig.allowedImageHosts) {
    this.allowedHosts = allowedHosts;
  }

  public isAllowedContentType(contentType: string): boolean {
    const normalized = contentType.split(';')[0].trim().toLowerCase();
    return this.allowedContentTypes.has(normalized);
  }

  public isAllowedHost(hostname: string): boolean {
    const normalized = hostname.toLowerCase();
    return this.allowedHosts.some(
      (allowed) =>
        normalized === allowed || normalized.endsWith(`.${allowed}`),
    );
  }

  public isPrivateIp(ipAddress: string): boolean {
    if (net.isIPv4(ipAddress)) {
      const octets = ipAddress.split('.').map(Number);
      if (octets.length !== 4 || octets.some((n) => Number.isNaN(n))) {
        return true;
      }
      const [a, b] = octets;
      if (a === 0 || a === 10 || a === 127) return true;
      if (a === 169 && b === 254) return true;
      if (a === 172 && b >= 16 && b <= 31) return true;
      if (a === 192 && b === 168) return true;
      if (a === 100 && b >= 64 && b <= 127) return true;
      if (a >= 224) return true;
      return false;
    }

    if (net.isIPv6(ipAddress)) {
      const lower = ipAddress.toLowerCase();
      if (
        lower === '::1' ||
        lower === '::' ||
        lower.startsWith('fc') ||
        lower.startsWith('fd') ||
        lower.startsWith('fe80') ||
        lower.startsWith('::ffff:127.') ||
        lower.startsWith('::ffff:10.') ||
        lower.startsWith('::ffff:192.168.') ||
        lower.startsWith('::ffff:169.254.')
      ) {
        return true;
      }
      return false;
    }

    return true;
  }

  public async validateTargetUrl(rawUrl: string): Promise<URL> {
    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      throw new Error('Invalid image URL');
    }

    if (parsed.protocol !== 'https:') {
      throw new Error('Only HTTPS image URLs are permitted');
    }
    if (parsed.username || parsed.password) {
      throw new Error('URL credentials are not allowed');
    }

    const hostname = parsed.hostname.toLowerCase();
    if (
      hostname === 'localhost' ||
      hostname.endsWith('.local') ||
      hostname.endsWith('.internal') ||
      net.isIP(hostname) !== 0
    ) {
      throw new Error('Target host is blocked for security reasons');
    }

    if (!this.isAllowedHost(hostname)) {
      throw new Error('Image host is not on the HTTPS whitelist');
    }

    const resolved = await dns.lookup(hostname, { all: true });
    if (resolved.length === 0) {
      throw new Error('Unable to resolve target host');
    }
    for (const record of resolved) {
      if (this.isPrivateIp(record.address)) {
        throw new Error('Resolved IP address is blocked (anti-SSRF)');
      }
    }

    return parsed;
  }

  public async fetchImage(rawUrl: string): Promise<ProxiedImageResult> {
    const safeUrl = await this.validateTargetUrl(rawUrl);

    const response = await fetch(safeUrl.toString(), {
      method: 'GET',
      redirect: 'error',
      signal: AbortSignal.timeout(this.timeoutMs),
    });

    if (!response.ok) {
      throw new Error('Upstream image request failed');
    }

    const rawContentType = (
      response.headers.get('content-type') || ''
    ).toLowerCase();
    const contentType = rawContentType.split(';')[0].trim();
    if (!this.isAllowedContentType(contentType)) {
      throw new Error('Upstream image format is not permitted');
    }

    const contentLength = Number(response.headers.get('content-length') || 0);
    if (contentLength > this.maxBytes) {
      throw new Error('Image exceeds maximum allowed size');
    }

    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.byteLength > this.maxBytes) {
      throw new Error('Image exceeds maximum allowed size');
    }

    return { buffer, contentType };
  }
}

export const imageProxy = new ImageProxy();
