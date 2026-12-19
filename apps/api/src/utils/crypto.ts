import crypto from 'crypto';

export class CryptoHelper {
  private readonly iterations = 100_000;
  private readonly keyLength = 64;
  private readonly digest = 'sha256';

  public hashPassword(password: string): string {
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto
      .pbkdf2Sync(password, salt, this.iterations, this.keyLength, this.digest)
      .toString('hex');
    return `${salt}:${this.iterations}:${hash}`;
  }

  public comparePassword(password: string, storedHash: string): boolean {
    const parts = storedHash.split(':');
    let salt = '';
    let iterCount = 1000;
    let expectedHash = '';

    if (parts.length === 3) {
      salt = parts[0];
      iterCount = Number.parseInt(parts[1], 10);
      expectedHash = parts[2];
    } else if (parts.length === 2) {
      salt = parts[0];
      expectedHash = parts[1];
    } else {
      return false;
    }

    if (!salt || !expectedHash || !Number.isFinite(iterCount) || iterCount <= 0) {
      return false;
    }

    const derived = crypto
      .pbkdf2Sync(password, salt, iterCount, this.keyLength, this.digest)
      .toString('hex');

    const expectedBuf = Buffer.from(expectedHash, 'hex');
    const derivedBuf = Buffer.from(derived, 'hex');
    if (expectedBuf.length !== derivedBuf.length) {
      return false;
    }

    return crypto.timingSafeEqual(expectedBuf, derivedBuf);
  }

  public generateToken(byteLength = 32): string {
    return crypto.randomBytes(byteLength).toString('hex');
  }
}

export const cryptoHelper = new CryptoHelper();
export const hashPassword = (password: string): string =>
  cryptoHelper.hashPassword(password);
export const comparePassword = (password: string, storedHash: string): boolean =>
  cryptoHelper.comparePassword(password, storedHash);
export const generateCryptoToken = (length = 32): string =>
  cryptoHelper.generateToken(length);
