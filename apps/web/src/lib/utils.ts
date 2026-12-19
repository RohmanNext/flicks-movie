import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function getImageUrl(imagePath?: string | null): string {
  if (!imagePath) return '';
  if (imagePath.startsWith('https://')) {
    return imagePath;
  }
  if (imagePath.startsWith('http://')) {
    return `https://${imagePath.slice(7)}`;
  }
  if (imagePath.startsWith('blob:') || imagePath.startsWith('data:image/')) {
    return imagePath;
  }
  if (imagePath.startsWith('/uploads/')) {
    const apiBase = (process.env.NEXT_PUBLIC_API_URL || '/api').replace(
      /\/api$/,
      '',
    );
    return `${apiBase}${imagePath}`;
  }
  return imagePath;
}

export function getApiErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === 'object') {
    const maybeAxios = err as {
      response?: { data?: { message?: string } };
      message?: string;
    };
    if (maybeAxios.response?.data?.message) {
      return maybeAxios.response.data.message;
    }
    if (maybeAxios.message) {
      return maybeAxios.message;
    }
  }
  return fallback;
}
