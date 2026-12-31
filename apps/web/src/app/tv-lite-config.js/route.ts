export function GET() {
  const host = process.env.NEXT_PUBLIC_PARTY_HOST || "";
  const commit = process.env.NEXT_PUBLIC_COMMIT_SHA || "";
  const body = "window.QUIZ_PARTY_HOST=" + JSON.stringify(host) + ";window.QUIZ_WEB_COMMIT=" + JSON.stringify(commit) + ";";
  return new Response(body, {
    headers: { "content-type": "application/javascript; charset=utf-8" },
  });
}
