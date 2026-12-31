import { MASCOT_ACCESSORIES, MASCOT_COLORS, type AvatarId } from "@quiz/protocol";

export type MascotColor = (typeof MASCOT_COLORS)[number];
export type MascotAccessory = (typeof MASCOT_ACCESSORIES)[number];

export const MASCOT_HEX: Record<MascotColor, string> = {
  cobalt: "#3B5BDB",
  coral: "#FF6B6B",
  sunshine: "#FFD43B",
  mint: "#20C997",
  grape: "#845EF7",
  sky: "#38BDF8",
};

export const MASCOT_COLOR_PT: Record<MascotColor, string> = {
  cobalt: "Cobalto",
  coral: "Coral",
  sunshine: "Sol",
  mint: "Menta",
  grape: "Uva",
  sky: "Céu",
};

export const MASCOT_ACCESSORY_PT: Record<MascotAccessory, string> = {
  none: "Nada",
  glasses: "Óculos",
  hat: "Chapéu",
  headphones: "Auscultadores",
  crown: "Coroa",
  bowtie: "Laço",
};

export function parseAvatar(id: string | undefined): { color: MascotColor; accessory: MascotAccessory } {
  const raw = String(id || "cobalt-none");
  const parts = raw.split("-");
  const color = (MASCOT_COLORS as readonly string[]).includes(parts[0] || "") ? (parts[0] as MascotColor) : "cobalt";
  const accessory = (MASCOT_ACCESSORIES as readonly string[]).includes(parts[1] || "")
    ? (parts[1] as MascotAccessory)
    : "none";
  return { color, accessory };
}

export function makeAvatar(color: MascotColor, accessory: MascotAccessory): AvatarId {
  return (color + "-" + accessory) as AvatarId;
}
