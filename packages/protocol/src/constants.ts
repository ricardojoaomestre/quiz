export const PROTOCOL_VERSION = 1 as const;

export const ROOM_CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
export const ROOM_CODE_LENGTH = 4;
export const MAX_PLAYERS = 20;

export const NICKNAME_MIN = 2;
export const NICKNAME_MAX = 14;

export const MASCOT_COLORS = ["cobalt", "coral", "sunshine", "mint", "grape", "sky"] as const;
export const MASCOT_ACCESSORIES = ["none", "glasses", "hat", "headphones", "crown", "bowtie"] as const;

export const AVATAR_IDS = [
  "cobalt-none",
  "cobalt-glasses",
  "cobalt-hat",
  "cobalt-headphones",
  "cobalt-crown",
  "cobalt-bowtie",
  "coral-none",
  "coral-glasses",
  "coral-hat",
  "coral-headphones",
  "coral-crown",
  "coral-bowtie",
  "sunshine-none",
  "sunshine-glasses",
  "sunshine-hat",
  "sunshine-headphones",
  "sunshine-crown",
  "sunshine-bowtie",
  "mint-none",
  "mint-glasses",
  "mint-hat",
  "mint-headphones",
  "mint-crown",
  "mint-bowtie",
  "grape-none",
  "grape-glasses",
  "grape-hat",
  "grape-headphones",
  "grape-crown",
  "grape-bowtie",
  "sky-none",
  "sky-glasses",
  "sky-hat",
  "sky-headphones",
  "sky-crown",
  "sky-bowtie",
] as const;

export const REACTION_EMOJIS = ["👏", "😂", "🔥", "😮", "❤️", "🎉"] as const;

export const SCORE_ACCURACY_WEIGHT = 1000;
export const SCORE_SPEED_WEIGHT = 400;

export const DEFAULT_ROUND_COUNT = 14;
export const TRIVIA_ROUNDS_PER_GAME = 3;

export const HOST_QR_VISIBLE_MS = 90_000;
export const ROOM_IDLE_TTL_MS = 30 * 60_000;

export const INTENT_RATE_LIMIT = 10;
export const CLOCK_PING_RATE_LIMIT = 20;
export const REACTION_RATE_LIMIT = 2;

export const TIMERS_MS = {
  ROUND_INTRO: 5_000,
  REVEAL: 6_000,
  LEADERBOARD: 5_000,
  count_objects: 20_000,
  balance_scales: 25_000,
  speed_math: 12_000,
  reaction_window: 3_000,
  memory_input: 15_000,
  memory_symbol: 1_200,
  memory_gap: 250,
  memory_attention: 3_000,
  odd_colour: 12_000,
  estimate_pct: 15_000,
  trivia: 15_000,
} as const;

export const ERROR_MESSAGES_PT: Record<string, string> = {
  ROOM_NOT_FOUND: "Sala não encontrada.",
  ROOM_FULL: "A sala está cheia (máximo 20 jogadores).",
  ROOM_EXISTS: "Este código de sala já está em uso.",
  NICKNAME_TAKEN: "Esse nome já está a ser usado.",
  INVALID_NICKNAME: "O nome deve ter entre 2 e 14 caracteres.",
  INVALID_AVATAR: "Personagem inválida.",
  NOT_HOST: "Só o anfitrião pode fazer isso.",
  BAD_PHASE: "Essa ação não é válida agora.",
  ALREADY_SUBMITTED: "Já respondeste.",
  INVALID_ANSWER: "Resposta inválida.",
  RATE_LIMITED: "Demasiados pedidos. Espera um momento.",
  UNAUTHORIZED: "Sessão inválida. Entra outra vez.",
  HOST_ALREADY_CLAIMED: "O anfitrião já foi reclamado.",
  UNKNOWN_INTENT: "Pedido desconhecido.",
  DUPLICATE_TAB: "Aberto noutro separador.",
  PROFILE_REQUIRED: "Escolhe um nome e uma personagem.",
  NOT_ENOUGH_PLAYERS: "É preciso pelo menos um jogador ligado.",
};
