const MAX_QR_CHARS = 400;

export function qrPayload(raw: string | null): string | null {
  if (!raw) return null;
  const value = raw.trim();
  if (value.length < 8 || value.length > MAX_QR_CHARS) return null;
  if (/\s/.test(value)) return null;
  if (value.indexOf("https://") !== 0 && value.indexOf("http://") !== 0) return null;
  return value;
}
