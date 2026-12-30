/* Who is asking? One answer, shared by every Worker (gze-bil, gze-stream-token).
 *
 * A Firebase ID token is a note signed by Google: "this person signed in to
 * genz-economics". We check the signature against Google's public keys, that the
 * note is current and meant for this project, and then the room's own rule. No
 * API key and no secret is involved.
 *
 * Two of the checks matter more than they look. The address has to be verified,
 * and the person has to have come through Google: Firebase can also accept
 * e-mail and password sign-ups, where anyone may type any address they like.
 *
 * The same rule lives in assets/js/firebase-config.js (GZE_emailAllowed), which
 * only decides what the page shows. This file is the one that enforces it, and
 * firestore.rules enforces it for the database.
 */
const PROJECT = "genz-economics";
const KEYS_URL = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
const OWNER = "harsharya7021@gmail.com";
const RSA = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" };
const ORIGINS = new Set([
  "https://genz-economics.com", "https://www.genz-economics.com",
  "http://localhost:4000", "http://127.0.0.1:4000", // jekyll serve, for testing
]);

/* isb.edu and its subdomains (pgp.isb.edu alumni), the owner, and any extra
 * addresses given as a comma-separated list. */
export function emailAllowed(email, guests = "") {
  const e = String(email || "").toLowerCase();
  if (/^[^@\s]+@([a-z0-9-]+\.)*isb\.edu$/.test(e)) return true;
  return e !== "" && [OWNER, ...String(guests).toLowerCase().split(",").map((s) => s.trim())].includes(e);
}

function bytes(b64url) {
  const bin = atob(b64url.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}
const decode = (part) => JSON.parse(new TextDecoder().decode(bytes(part)));

let keys = new Map(), fetchedAt = 0, goodUntil = 0;
async function keyFor(kid) {
  const now = Date.now();
  /* Google rotates its keys. An id we don't know means "look again", but at most
   * once a minute, so made-up ids can't turn us into a request generator. */
  if (now >= goodUntil || (!keys.has(kid) && now - fetchedAt > 60_000)) {
    try {
      const res = await fetch(KEYS_URL);
      if (!res.ok) throw new Error("HTTP " + res.status);
      const fresh = new Map();
      for (const jwk of (await res.json()).keys || [])
        fresh.set(jwk.kid, await crypto.subtle.importKey("jwk", jwk, RSA, false, ["verify"]));
      const age = /max-age=(\d+)/.exec(res.headers.get("cache-control") || "");
      keys = fresh; fetchedAt = now; goodUntil = now + Math.min(age ? +age[1] : 3600, 21600) * 1000;
    } catch (err) {
      if (!keys.has(kid)) throw new Error("Google's keys are unreachable: " + err.message);
    }
  }
  return keys.get(kid);
}

/* The token's claims, or null if it isn't a current, genuine token for this project. */
async function claimsOf(idToken) {
  const parts = String(idToken || "").split(".");
  if (parts.length !== 3) return null;
  let header, c, signature;
  try { header = decode(parts[0]); c = decode(parts[1]); signature = bytes(parts[2]); } catch { return null; }
  const now = Date.now() / 1000;
  if (header.alg !== "RS256" || !header.kid) return null;
  if (c.aud !== PROJECT || c.iss !== "https://securetoken.google.com/" + PROJECT) return null;
  if (typeof c.sub !== "string" || !c.sub) return null;
  if (!(c.exp > now - 60) || !(c.iat <= now + 300)) return null; // a minute's grace for clocks
  const key = await keyFor(header.kid);
  if (!key) return null;
  const ok = await crypto.subtle.verify(RSA.name, key, signature, new TextEncoder().encode(parts[0] + "." + parts[1]));
  return ok ? c : null;
}

/* { status: 200, uid, email } for someone who belongs here; 401 for nobody we
 * can identify; 403 for somebody we can, who isn't on the list. */
export async function viewer(idToken, guests) {
  const c = await claimsOf(idToken);
  if (!c) return { status: 401 };
  const viaGoogle = c.firebase && c.firebase.sign_in_provider === "google.com";
  if (c.email_verified !== true || !viaGoogle || !emailAllowed(c.email, guests)) return { status: 403 };
  return { status: 200, uid: c.sub, email: c.email };
}

/* Replies that the site's own pages can read, and nobody else's. */
export function responder(request) {
  const origin = request.headers.get("origin") || "";
  const headers = { "content-type": "application/json", "cache-control": "no-store", vary: "origin" };
  if (ORIGINS.has(origin)) Object.assign(headers, {
    "access-control-allow-origin": origin,
    "access-control-allow-methods": "POST, OPTIONS",
    "access-control-allow-headers": "content-type, authorization",
    "access-control-max-age": "86400",
  });
  return (body, status = 200) => new Response(body === null ? null : JSON.stringify(body), { status, headers });
}

/* True unless this person has used up their share of the minute. Without the
 * binding in wrangler.toml there is no limit, and a limiter that is itself
 * broken doesn't lock people out. */
export async function withinLimit(limiter, uid) {
  if (!limiter) return true;
  try { return (await limiter.limit({ key: uid })).success; } catch { return true; }
}
