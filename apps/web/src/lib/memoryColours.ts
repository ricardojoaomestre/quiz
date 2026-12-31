export const MEMORY_COLOURS: Record<string, string> = {
  vermelho: "#E03131",
  azul: "#3B5BDB",
  verde: "#2F9E44",
  amarelo: "#F59F00",
};

export function isMemoryColour(symbol: string): boolean {
  return Boolean(MEMORY_COLOURS[symbol]);
}

export function memoryColourInk(symbol: string): string {
  return symbol === "amarelo" ? "#0f172a" : "#ffffff";
}
