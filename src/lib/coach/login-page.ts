import type { Team } from "./teams.ts";

const escape = (text: string) =>
  text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/**
 * The password page: a plain form that works in any browser. It is an HTML
 * string (not a React page) because the proxy answers with it before the
 * request reaches the app.
 */
export function coachLoginPage(
  team: Team,
  problem?: string,
  status = 401,
): Response {
  const html = `<!doctype html>
<html lang="en-CA">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${escape(team.label)} practice plan</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; min-height: 100dvh; background: #0f1a3a; color: #fff;
    font: 500 18px/1.4 system-ui, -apple-system, "Segoe UI", sans-serif;
    display: flex; align-items: center; justify-content: center; padding: 24px; }
  main { width: 100%; max-width: 24rem; display: flex; flex-direction: column; gap: 16px; }
  h1 { margin: 0; font-size: 2rem; line-height: 1.1; }
  p { margin: 0; color: #c7d0e5; }
  .problem { color: #ffb4a8; }
  label { font-weight: 600; }
  input { width: 100%; padding: 16px; font-size: 18px; border-radius: 12px;
    border: 1px solid #4a5a8a; background: #1d2b55; color: #fff; margin-top: 6px; }
  button { width: 100%; padding: 18px; font-size: 20px; font-weight: 700;
    border: 0; border-radius: 14px; background: #376fc2; color: #fff; }
</style>
</head>
<body>
<main>
  <h1>${escape(team.name)}</h1>
  <p>${escape(problem ?? "Enter the password to see the practice plan.")}</p>
  <form method="post" action="${escape(team.path)}/unlock" style="display:flex;flex-direction:column;gap:16px">
    <div>
      <label for="password">Password</label>
      <input id="password" name="password" type="password" autocomplete="current-password"
        autocapitalize="none" autocorrect="off" spellcheck="false" autofocus required>
    </div>
    <button type="submit">See the plan</button>
  </form>
</main>
</body>
</html>`;
  return new Response(html, {
    status,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
