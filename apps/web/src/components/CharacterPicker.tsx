"use client";

import { MASCOT_ACCESSORIES, MASCOT_COLORS } from "@quiz/protocol";
import { Mascot } from "@/components/Mascot";
import {
  MASCOT_ACCESSORY_PT,
  MASCOT_COLOR_PT,
  MASCOT_HEX,
  makeAvatar,
  type MascotAccessory,
  type MascotColor,
} from "@/lib/mascot";

export function CharacterPicker({
  color,
  accessory,
  onColor,
  onAccessory,
}: {
  color: MascotColor;
  accessory: MascotAccessory;
  onColor: (color: MascotColor) => void;
  onAccessory: (accessory: MascotAccessory) => void;
}) {
  const avatarId = makeAvatar(color, accessory);
  return (
    <div className="qr-card" data-testid="character-picker">
      <Mascot avatarId={avatarId} size={72} title="A tua personagem" />
      <p className="phone-kicker">Cor</p>
      <div className="pick-grid">
        {MASCOT_COLORS.map(function (id) {
          return (
            <button
              key={id}
              type="button"
              className={"swatch swatch-" + id + (color === id ? " is-on" : "")}
              data-testid={"color-" + id}
              onClick={function () {
                onColor(id);
              }}
              style={{ background: MASCOT_HEX[id] }}
            >
              {MASCOT_COLOR_PT[id]}
            </button>
          );
        })}
      </div>
      <p className="phone-kicker">Acessório</p>
      <div className="pick-grid two">
        {MASCOT_ACCESSORIES.map(function (id) {
          return (
            <button
              key={id}
              type="button"
              className={"pick" + (accessory === id ? " is-on" : "")}
              data-testid={"accessory-" + id}
              onClick={function () {
                onAccessory(id);
              }}
            >
              {MASCOT_ACCESSORY_PT[id]}
            </button>
          );
        })}
      </div>
    </div>
  );
}
