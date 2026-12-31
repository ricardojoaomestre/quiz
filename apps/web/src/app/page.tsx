import Link from "next/link";
import { StageBackground } from "@/components/StageBackground";

export default function HomePage() {
  return (
    <main className="page phone">
      <StageBackground />
      <h1>Quiz de festa</h1>
      <p>Abre o ecrã da sala na TV e entra com o telemóvel.</p>
      <p>
        <Link className="btn btn-secondary" href="/tv" style={{ width: "100%", textAlign: "center" }}>
          Criar sala (TV)
        </Link>
      </p>
      <JoinForm />
    </main>
  );
}

function JoinForm() {
  return (
    <form className="stack" action="/j" method="get">
      <label>
        Código da sala
        <input className="input" name="c" maxLength={4} autoCapitalize="characters" />
      </label>
      <div className="thumb-bar">
        <button className="btn" type="submit">
          Entrar
        </button>
      </div>
    </form>
  );
}
