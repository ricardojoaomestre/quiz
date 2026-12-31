export function GET() {
  const host = process.env.NEXT_PUBLIC_PARTY_HOST || "";
  return new Response("window.QUIZ_PARTY_HOST=" + JSON.stringify(host) + ";", {
    headers: { "content-type": "application/javascript; charset=utf-8" },
  });
}
