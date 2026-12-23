// Shared validation, formatting, distance, and image-compression helpers

export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;

export function sanitizeId(raw: string, fallbackPrefix = 'id'): string {
  const cleaned = String(raw || '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 120);
  if (!cleaned || !ID_PATTERN.test(cleaned)) {
    return `${fallbackPrefix}_${Date.now()}`;
  }
  return cleaned;
}

export function clampText(raw: string | undefined, maxLength: number): string {
  return String(raw ?? '').trim().slice(0, maxLength);
}

export function clampNumber(raw: number, min: number, max: number): number {
  if (!Number.isFinite(raw)) return min;
  return Math.min(max, Math.max(min, raw));
}

export function calculateDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export function formatTimestamp(ts: unknown): string {
  if (!ts) return '—';
  if (typeof ts === 'string') {
    const d = new Date(ts);
    return Number.isNaN(d.getTime())
      ? ts
      : d.toLocaleString('en-IN', {
          day: '2-digit',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
        });
  }
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts) {
    const d = (ts as { toDate: () => Date }).toDate();
    return d.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  return '—';
}

export function timestampToMs(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'string') {
    const parsed = Date.parse(ts);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts) {
    return (ts as { toMillis: () => number }).toMillis();
  }
  return 0;
}

export async function compressImageToDataUrl(
  file: File,
  maxWidth = 1280,
  quality = 0.82,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read selected photo file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image format.'));
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const width = Math.round(img.width * scale);
        const height = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export async function getBrowserCoordinates(): Promise<{
  lat: number;
  lng: number;
  accuracyMeters: number;
  capturedAt: string;
  source: 'device_gps' | 'site_fallback';
}> {
  if (!navigator.geolocation) {
    throw new Error('Geolocation is not supported by this browser.');
  }
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
          accuracyMeters: Math.round(pos.coords.accuracy || 15),
          capturedAt: new Date().toISOString(),
          source: 'device_gps',
        });
      },
      (err) => {
        reject(new Error(err.message || 'Location permission denied. Enable GPS to continue.'));
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 5000 },
    );
  });
}

export async function captureCoordinatesWithFallback(
  fallbackLat = 28.4595,
  fallbackLng = 77.0266,
): Promise<{
  lat: number;
  lng: number;
  accuracyMeters: number;
  capturedAt: string;
  source: 'device_gps' | 'site_fallback';
}> {
  if (typeof navigator !== 'undefined' && navigator.geolocation) {
    try {
      return await new Promise((resolve, reject) => {
        const timer = window.setTimeout(() => {
          reject(new Error('GPS timed out'));
        }, 4000);
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            window.clearTimeout(timer);
            resolve({
              lat: Number(pos.coords.latitude.toFixed(6)),
              lng: Number(pos.coords.longitude.toFixed(6)),
              accuracyMeters: Math.round(pos.coords.accuracy || 15),
              capturedAt: new Date().toISOString(),
              source: 'device_gps',
            });
          },
          (err) => {
            window.clearTimeout(timer);
            reject(err);
          },
          { enableHighAccuracy: true, timeout: 3800, maximumAge: 15000 },
        );
      });
    } catch {
      // Fall back smoothly to assigned site coordinates so photo upload is never blocked
    }
  }
  return {
    lat: Number(fallbackLat.toFixed(6)),
    lng: Number(fallbackLng.toFixed(6)),
    accuracyMeters: 35,
    capturedAt: new Date().toISOString(),
    source: 'site_fallback',
  };
}

export function isValidEmailFormat(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function formatAuthError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err || 'Authentication failed.');
  if (!msg || msg === '[object Object]') {
    return 'Something went wrong. Please check your details and try again.';
  }
  return msg;
}
