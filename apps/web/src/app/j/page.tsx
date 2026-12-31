"use client";

import { StageBackground } from "@/components/StageBackground";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useState } from "react";
import { isRoomCode, normalizeRoomCode } from "@quiz/protocol";

function JoinCodeInner() {
  const params = useSearchParams();
  const router = useRouter();
  const [code, setCode] = useState(params.get("c") || "");
  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const next = normalizeRoomCode(code);
    if (isRoomCode(next)) router.push("/j/" + next);
  }
  return (
    <main className="page phone">
      <StageBackground />
      <p className="phone-kicker">Quiz de festa</p>
      <h1>Entrar na sala</h1>
      <form onSubmit={onSubmit}>
        <input
          className="input"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          maxLength={4}
          autoCapitalize="characters"
          placeholder="Código"
        />
        <div className="thumb-bar">
          <button className="btn" type="submit">
            Continuar
          </button>
        </div>
      </form>
    </main>
  );
}

export default function JoinCodePage() {
  return (
    <Suspense fallback={<main className="page">A carregar…</main>}>
      <JoinCodeInner />
    </Suspense>
  );
}
