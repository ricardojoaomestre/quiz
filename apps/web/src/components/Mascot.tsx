"use client";

import { MASCOT_HEX, parseAvatar, type MascotAccessory } from "@/lib/mascot";

export function Mascot({
  avatarId,
  size = 88,
  locked = false,
  dim = false,
  title,
}: {
  avatarId: string;
  size?: number;
  locked?: boolean;
  dim?: boolean;
  title?: string;
}) {
  const { color, accessory } = parseAvatar(avatarId);
  const fill = MASCOT_HEX[color];
  return (
    <svg
      className={"mascot" + (locked ? " is-locked" : "") + (dim ? " is-dim" : "")}
      width={size}
      height={size}
      viewBox="0 -8 80 104"
      role="img"
      aria-label={title || "Personagem"}
    >
      <ellipse cx="40" cy="86" rx="18" ry="4" fill="rgba(15,23,42,0.12)" />
      <rect x="16" y="10" width="48" height="68" rx="24" fill={fill} stroke="rgba(15,23,42,0.12)" strokeWidth="1.4" />
      <ellipse className="mascot-eye" cx="31" cy="40" rx="4.2" ry="5.2" fill="#0F172A" />
      <ellipse className="mascot-eye" cx="49" cy="40" rx="4.2" ry="5.2" fill="#0F172A" />
      <circle cx="32.4" cy="38.4" r="1.3" fill="#fff" />
      <circle cx="50.4" cy="38.4" r="1.3" fill="#fff" />
      <ellipse cx="24" cy="50" rx="5" ry="3" fill="#FF6B6B" opacity="0.45" />
      <ellipse cx="56" cy="50" rx="5" ry="3" fill="#FF6B6B" opacity="0.45" />
      <path d="M32 56 Q40 63 48 56" fill="none" stroke="#0F172A" strokeWidth="2.2" strokeLinecap="round" />
      <Accessory kind={accessory} />
    </svg>
  );
}

function Accessory({ kind }: { kind: MascotAccessory }) {
  if (kind === "glasses") {
    return (
      <g fill="none" stroke="#0F172A" strokeWidth="2">
        <circle cx="31" cy="40" r="8" />
        <circle cx="49" cy="40" r="8" />
        <path d="M39 40 H41" />
      </g>
    );
  }
  if (kind === "hat") {
    return (
      <g>
        <rect x="22" y="8" width="36" height="8" rx="3" fill="#0F172A" />
        <rect x="28" y="0" width="24" height="12" rx="4" fill="#0F172A" />
      </g>
    );
  }
  if (kind === "headphones") {
    return (
      <g fill="none" stroke="#0F172A" strokeWidth="3">
        <path d="M18 42 Q18 16 40 16 Q62 16 62 42" />
        <rect x="12" y="38" width="8" height="14" rx="3" fill="#0F172A" stroke="none" />
        <rect x="60" y="38" width="8" height="14" rx="3" fill="#0F172A" stroke="none" />
      </g>
    );
  }
  if (kind === "crown") {
    return <path d="M24 16 L30 6 L40 14 L50 6 L56 16 Z" fill="#FFD43B" stroke="#0F172A" strokeWidth="1.4" />;
  }
  if (kind === "bowtie") {
    return (
      <g fill="#0F172A">
        <path d="M28 68 L40 74 L28 80 Z" />
        <path d="M52 68 L40 74 L52 80 Z" />
        <circle cx="40" cy="74" r="2.4" />
      </g>
    );
  }
  return null;
}
