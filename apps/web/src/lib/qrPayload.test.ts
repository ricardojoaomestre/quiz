import { describe, expect, it } from "vitest";
import { qrPayload } from "./qrPayload";

describe("qrPayload", function () {
  it("accepts a join or host URL", function () {
    expect(qrPayload("https://quiz.example/j/K7QM")).toBe("https://quiz.example/j/K7QM");
    expect(qrPayload("https://quiz.example/h/K7QM?k=abc")).toBe("https://quiz.example/h/K7QM?k=abc");
  });

  it("rejects empty, oversized, or non-http values", function () {
    expect(qrPayload(null)).toBeNull();
    expect(qrPayload("javascript:alert(1)")).toBeNull();
    expect(qrPayload("https://quiz.example/j/K7QM extra")).toBeNull();
    expect(qrPayload("https://x/" + "a".repeat(400))).toBeNull();
  });
});
