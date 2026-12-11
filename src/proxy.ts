// Tijdelijk offline: elk verzoek krijgt een 503-pagina.
// Weer online zetten: verwijder dit bestand en push naar main.

const html = `<!DOCTYPE html>
<html lang="nl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Lean AI Studio</title>
<style>
  body { margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center;
         font-family: system-ui, sans-serif; background: #fafafa; color: #111; text-align: center; padding: 24px; }
  h1 { font-size: 1.5rem; margin: 0 0 8px; }
  p { margin: 0; color: #555; }
</style>
</head>
<body>
  <div>
    <h1>Lean AI Studio</h1>
    <p>De website is tijdelijk niet beschikbaar.</p>
  </div>
</body>
</html>`;

export function proxy() {
  return new Response(html, {
    status: 503,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "retry-after": "86400",
      "cache-control": "no-store",
    },
  });
}

export const config = {
  matcher: "/:path*",
};
