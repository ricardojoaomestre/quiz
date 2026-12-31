import { TIMERS_MS } from "@quiz/protocol";
import { closenessAccuracy, scoreFromAccuracy } from "./scoring.js";
import type { ChallengeModule } from "./types.js";

export type ShapeKind = "circle" | "square" | "triangle";

export interface CountShape {
  kind: ShapeKind;
  x: number;
  y: number;
  size: number;
  fill: string;
  target: boolean;
}

export interface CountPrivate {
  targetKind: ShapeKind;
  targetFill: string;
  count: number;
  shapes: CountShape[];
}

const FILLS = ["#d32f2f", "#1565c0", "#2e7d32", "#f9a825", "#6a1b9a"];
const KINDS: ShapeKind[] = ["circle", "square", "triangle"];
const KIND_PT: Record<ShapeKind, string> = {
  circle: "círculos",
  square: "quadrados",
  triangle: "triângulos",
};

export type CountTvShape = Omit<CountShape, "target">;

export const countObjects: ChallengeModule<
  CountPrivate,
  { prompt: string; shapes: CountTvShape[]; targetKind: ShapeKind; targetFill: string },
  { kind: "numeric"; prompt: string; min: number; max: number },
  number
> = {
  type: "count_objects",
  generate(input, rng) {
    const targetCount = input.difficulty === 1 ? rng.int(8, 12) : input.difficulty === 2 ? rng.int(12, 18) : rng.int(16, 24);
    const distractors = input.difficulty === 1 ? rng.int(4, 7) : rng.int(6, 12);
    const targetKind = rng.pick(KINDS);
    const targetFill = rng.pick(FILLS);
    const shapes: CountShape[] = [];
    const place = (target: boolean) => {
      const kind = target ? targetKind : rng.pick(KINDS.filter((k) => k !== targetKind || rng.next() > 0.5));
      const fill = target ? targetFill : rng.pick(FILLS);
      shapes.push({
        kind: target ? targetKind : kind === targetKind && fill === targetFill ? rng.pick(KINDS.filter((k) => k !== targetKind)) : kind,
        x: rng.int(6, 90),
        y: rng.int(10, 86),
        size: rng.int(5, 9),
        fill: target ? targetFill : fill,
        target,
      });
    };
    for (let i = 0; i < targetCount; i++) place(true);
    for (let i = 0; i < distractors; i++) place(false);
    const shuffled = rng.shuffle(shapes);
    const prompt = `Quantos ${KIND_PT[targetKind]} ${targetFill === "#d32f2f" ? "vermelhos" : targetFill === "#1565c0" ? "azuis" : targetFill === "#2e7d32" ? "verdes" : targetFill === "#f9a825" ? "amarelos" : "roxos"} há?`;
    const tvShapes = shuffled.map(function (shape) {
      return { kind: shape.kind, x: shape.x, y: shape.y, size: shape.size, fill: shape.fill };
    });
    return {
      private: { targetKind, targetFill, count: targetCount, shapes: shuffled },
      tv: { prompt, shapes: tvShapes, targetKind, targetFill },
      phone: { kind: "numeric", prompt: "Quantos contaste?", min: 0, max: 40 },
      introMs: TIMERS_MS.ROUND_INTRO,
      answerMs: TIMERS_MS.count_objects,
    };
  },
  validate(_priv, payload) {
    const value = typeof payload === "number" ? payload : Number(payload);
    if (!Number.isInteger(value) || value < 0 || value > 99) return { error: "INVALID_ANSWER" };
    return value;
  },
  score(priv, answer, timing) {
    const accuracy = answer === priv.count ? 1 : closenessAccuracy(answer, priv.count);
    return scoreFromAccuracy(accuracy, timing, answer === priv.count ? "Contagem exacta" : `Havia ${priv.count}`);
  },
  reveal(priv) {
    return {
      count: priv.count,
      targetKind: priv.targetKind,
      targets: priv.shapes.map(function (shape) {
        return shape.target;
      }),
    };
  },
};
