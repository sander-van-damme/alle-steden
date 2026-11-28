// The data stays on this origin, so redirecting does not move or erase any visits.
export function visitsRedirect() {
  return `<!doctype html>
<html lang="nl-BE">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="refresh" content="0; url=../steden/">
  <title>Steden van België · Alle Steden</title>
</head>
<body><main><p><a href="../steden/">Naar Steden</a></p></main></body>
</html>`;
}
