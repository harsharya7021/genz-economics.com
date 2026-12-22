/* Decap CMS ⇄ GitHub sign-in broker (Cloudflare Worker).
 *
 * GitHub Pages can't do the OAuth token exchange (no server), so /admin/
 * hands off to this tiny broker:
 *   1. the editor opens  <base_url>/auth  in a small window
 *   2. we send that window to GitHub's consent screen, with a one-time `state`
 *      that is also kept in a cookie only this Worker can read
 *   3. GitHub returns to /callback; the two states have to match
 *   4. we swap the code for a token and hand it to the editor window
 *
 * The token can write to the repository, so step 4 hands it to our own editor
 * and to no other page, whoever opened the window.
 *
 * Only GitHub accounts with WRITE access to the repo can save. That repo
 * permission IS the "editorial rights" control: add or remove collaborators
 * on GitHub.
 *
 * Secrets (set with wrangler, never commit them):
 *   GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET
 * Var (wrangler.toml): GITHUB_SCOPE. `public_repo` is enough while the
 *   repository is public; a private one needs `repo`.
 */
const EDITOR_ORIGINS = ["https://genz-economics.com", "https://www.genz-economics.com"];
const COOKIE = "__Host-gze-cms-state"; // __Host-: this exact host, https only
const COOKIE_FLAGS = "Path=/; HttpOnly; Secure; SameSite=Lax";

const inScript = (value) => JSON.stringify(value).replace(/</g, "\\u003c");

function page(text, script = "", status = 200) {
  const nonce = crypto.randomUUID();
  return new Response(
    `<!doctype html><html lang="en"><meta charset="utf-8"><title>Editor sign-in</title><body><p>${text}</p>` +
      (script && `<script nonce="${nonce}">${script}</script>`) + "</body></html>",
    {
      status,
      headers: {
        "content-type": "text/html; charset=utf-8",
        "content-security-policy": `default-src 'none'; script-src 'nonce-${nonce}'; frame-ancestors 'none'`,
        "cache-control": "no-store",
        "referrer-policy": "no-referrer",
        "x-content-type-options": "nosniff",
        "set-cookie": `${COOKIE}=; Max-Age=0; ${COOKIE_FLAGS}`, // each state works once
      },
    });
}

/* Decap's handshake, in the right order: this window announces itself
   ("authorizing:github"), the editor echoes the same string back, and only
   then does this window deliver the result. Sending it unprompted lands before
   the editor is listening — the bug that left this window hanging on
   2026-07-10. Announcements and results go to our own editor's address only. */
const handover = (message) => `(function () {
  var message = ${inScript(message)}, editors = ${inScript(EDITOR_ORIGINS)};
  window.addEventListener("message", function receive(e) {
    if (e.data !== "authorizing:github" || editors.indexOf(e.origin) === -1) return;
    window.removeEventListener("message", receive);
    window.opener.postMessage(message, e.origin);
    setTimeout(function () { window.close(); }, 150);
  });
  if (window.opener) editors.forEach(function (o) { window.opener.postMessage("authorizing:github", o); });
})();`;

const finish = (ok, payload) => page(
  ok ? "Signed in. You can close this window." : "Sign-in failed. Close this window and try again.",
  handover(`authorization:github:${ok ? "success" : "error"}:${JSON.stringify(payload)}`));

async function exchange(code, env) {
  const res = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ client_id: env.GITHUB_CLIENT_ID, client_secret: env.GITHUB_CLIENT_SECRET, code }),
  });
  return res.json();
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== "/auth" && url.pathname !== "/callback") return page("The editor's sign-in broker is up.");
    if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET) {
      console.error("GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET are not set");
      return page("Editor sign-in isn't set up yet.", "", 503);
    }

    if (url.pathname === "/auth") {
      const state = crypto.randomUUID();
      const to = new URL("https://github.com/login/oauth/authorize");
      to.searchParams.set("client_id", env.GITHUB_CLIENT_ID);
      to.searchParams.set("redirect_uri", `${url.origin}/callback`);
      to.searchParams.set("scope", env.GITHUB_SCOPE || "public_repo");
      to.searchParams.set("state", state);
      return new Response(null, {
        status: 302,
        headers: { location: to.href, "set-cookie": `${COOKIE}=${state}; Max-Age=600; ${COOKIE_FLAGS}`, "cache-control": "no-store" },
      });
    }

    const kept = (request.headers.get("cookie") || "").split(/;\s*/).find((c) => c.startsWith(COOKIE + "="));
    const state = url.searchParams.get("state");
    if (!state || !kept || kept.slice(COOKIE.length + 1) !== state)
      return page("This sign-in link has expired or wasn't started from the editor. Close this window and try again.", "", 403);

    const code = url.searchParams.get("code");
    if (!code) return finish(false, { error: url.searchParams.get("error_description") || "Sign-in was cancelled." });
    try {
      const data = await exchange(code, env);
      if (data.access_token) return finish(true, { token: data.access_token, provider: "github" });
      console.error("GitHub refused the code:", data.error, data.error_description);
      return finish(false, { error: data.error_description || data.error || "GitHub sent no token." });
    } catch (err) {
      console.error("broker:", err);
      return finish(false, { error: "GitHub couldn't be reached. Try again." });
    }
  },
};
