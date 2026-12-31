export function originAllowed(
  origin: string | null,
  allowed: string,
  options: { allowLanOrigins?: boolean; allowMissingOrigin?: boolean } = {},
): boolean {
  if (!origin) return Boolean(options.allowMissingOrigin);
  const list = allowed
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const matched = list.some((entry) => {
    if (entry.includes("*")) {
      const re = new RegExp(`^${entry.replace(/\./g, "\\.").replace(/\*/g, ".*")}$`);
      return re.test(origin);
    }
    return entry === origin;
  });
  if (matched) return true;
  return Boolean(options.allowLanOrigins && isPrivateLanOrigin(origin));
}

export function isPrivateLanOrigin(origin: string): boolean {
  try {
    const url = new URL(origin);
    if (url.protocol !== "http:" && url.protocol !== "https:") return false;
    const host = url.hostname;
    if (host === "localhost" || host === "127.0.0.1") return true;
    const parts = host.split(".").map(Number);
    if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n))) return false;
    const a = parts[0] as number;
    const b = parts[1] as number;
    if (a === 10) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    return false;
  } catch {
    return false;
  }
}
