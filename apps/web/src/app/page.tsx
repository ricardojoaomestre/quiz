import Link from "next/link";

export default function HomePage() {
  return (
    <main className="page stack">
      <h1>Quiz de festa</h1>
      <p>Abre o ecrã da sala na TV e entra com o telemóvel.</p>
      <p>
        <Link className="btn" href="/tv">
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
      <button className="btn" type="submit">
        Entrar
      </button>
    </form>
  );
}
