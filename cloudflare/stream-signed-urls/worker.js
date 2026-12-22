/* Stream signed-playback-token minter — the ACTUAL hard gate on lecture
   recordings (ARCHITECTURE.md "Phase 2 — Hard-gate the honeypot").

   Why this exists: until now, any session post with a `stream_id` embedded
   a plain `https://customer-CODE.cloudflarestream.com/{uid}/iframe` URL.
   That URL plays for ANYONE on the internet who has it — our own site's
   sign-in state has zero bearing on whether Cloudflare serves the video.
   Viewing page source (or just watching network requests) hands anyone
   the UID, permanently. This Worker, plus `requireSignedURLs: true` on
   every video (see README's one-time migration step), makes Cloudflare
   itself refuse the plain UID and only serve playback against a short-
   lived, per-viewer, cryptographically signed token minted HERE — and
   only after we've verified the caller is actually signed in as an
   allowed viewer. No amount of URL-sharing or view-source helps once
   this is live; a leaked token expires (default 4 hours) and was tied to
   one specific video anyway.

   Deploy: `npx wrangler deploy` from this folder, or deploy-workers.command.
   Needs two things set as Worker secrets (never in this file, never in
   git): STREAM_SIGNING_KEY_ID and STREAM_SIGNING_KEY_PEM. Who counts as an
   allowed viewer is decided in ../shared/viewer.js.

   Honesty check, stated plainly (also in HANDOFF.md): this stops the
   video from being *fetchable* by anyone but a signed-in, allowed viewer.
   It cannot stop that viewer from pointing a phone camera at their own
   screen, or using OS-level screen recording — no web technology can.
   The email watermark burned into the player (site.js) is the deterrent
   and forensic trace for that case; this Worker is what makes the file
   itself un-fetchable without signing in. Two different problems, two
   different fixes. */

import { viewer, responder, withinLimit } from "../shared/viewer.js";

const TOKEN_TTL_SECONDS = 4 * 60 * 60; // 4 hours — long enough for one sitting, short enough to matter

const b64url = (buf) =>
  btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const b64urlStr = (str) => b64url(new TextEncoder().encode(str));

function pemToArrayBuffer(pem) {
  const b64 = pem.replace(/-----BEGIN [^-]+-----/, "").replace(/-----END [^-]+-----/, "").replace(/\s+/g, "");
  const bin = atob(b64);
  const buf = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
  return buf.buffer;
}

/* Cloudflare returns the signing key as base64-of-PEM, and the PEM inside is
   PKCS#1 ("BEGIN RSA PRIVATE KEY") — Web Crypto only imports PKCS#8. Unwrap
   the base64 if needed, then wrap the PKCS#1 DER in a PKCS#8 envelope
   (SEQUENCE { version 0, rsaEncryption AlgorithmIdentifier, OCTET STRING }). */
function derLen(n) { if (n < 128) return [n]; const b = []; while (n > 0) { b.unshift(n & 0xff); n >>= 8; } return [0x80 | b.length, ...b]; }
function derWrap(tag, bytes) { return new Uint8Array([tag, ...derLen(bytes.length), ...bytes]); }
function pkcs1ToPkcs8(pkcs1) {
  const version = new Uint8Array([0x02, 0x01, 0x00]);
  const algId = new Uint8Array([0x30, 0x0d, 0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x01, 0x05, 0x00]);
  const octet = derWrap(0x04, new Uint8Array(pkcs1));
  const body = new Uint8Array(version.length + algId.length + octet.length);
  body.set(version, 0); body.set(algId, version.length); body.set(octet, version.length + algId.length);
  return derWrap(0x30, body).buffer;
}

let cachedKey = null;
async function getSigningKey(pem) {
  if (cachedKey) return cachedKey;
  if (!pem.includes("-----BEGIN")) pem = atob(pem.replace(/\s+/g, ""));  /* base64-of-PEM → PEM */
  let der = pemToArrayBuffer(pem);
  if (/BEGIN RSA PRIVATE KEY/.test(pem)) der = pkcs1ToPkcs8(der);         /* PKCS#1 → PKCS#8 */
  cachedKey = await crypto.subtle.importKey(
    "pkcs8", der,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false, ["sign"]
  );
  return cachedKey;
}

/* Cloudflare Stream's own signed-token shape: RS256 JWT, `kid` in the
   header (their key id, not ours), payload `sub` = video uid + `exp`
   (+ optional `downloadable`, `accessRules`). Matches Cloudflare's
   documented Node example 1:1, just built with Web Crypto instead of
   the `jsonwebtoken` npm package (Workers-portable, zero dependencies). */
async function signStreamToken(uid, keyId, pem) {
  const header = { alg: "RS256", kid: keyId };
  const payload = {
    sub: uid,
    kid: keyId,
    exp: Math.floor(Date.now() / 1000) + TOKEN_TTL_SECONDS,
    downloadable: false,
  };
  const signingInput = `${b64urlStr(JSON.stringify(header))}.${b64urlStr(JSON.stringify(payload))}`;
  const key = await getSigningKey(pem);
  const sig = await crypto.subtle.sign(
    { name: "RSASSA-PKCS1-v1_5" }, key, new TextEncoder().encode(signingInput)
  );
  return `${signingInput}.${b64url(sig)}`;
}

async function handle(request, env, reply) {
  let body;
  try { body = await request.json(); } catch { return reply({ error: "bad json" }, 400); }
  const { idToken, uid } = body || {};
  if (!idToken || !uid) return reply({ error: "idToken and uid required" }, 400);
  if (!/^[a-f0-9]{32}$/i.test(uid)) return reply({ error: "bad uid" }, 400);

  const who = await viewer(idToken);
  if (who.status === 401) return reply({ error: "sign in first" }, 401);
  if (who.status === 403) return reply({ error: "isb-only" }, 403);
  if (!(await withinLimit(env.LIMIT, who.uid))) return reply({ error: "too many requests" }, 429);

  if (!env.STREAM_SIGNING_KEY_ID || !env.STREAM_SIGNING_KEY_PEM) {
    console.error("STREAM_SIGNING_KEY_ID / STREAM_SIGNING_KEY_PEM are not set");
    return reply({ error: "not configured" }, 503);
  }
  const token = await signStreamToken(uid, env.STREAM_SIGNING_KEY_ID, env.STREAM_SIGNING_KEY_PEM);
  return reply({ token, expiresIn: TOKEN_TTL_SECONDS });
}

export default {
  async fetch(request, env) {
    const reply = responder(request);
    if (request.method === "OPTIONS") return reply(null, 204);
    if (request.method !== "POST") return reply({ error: "POST only" }, 405);
    try {
      return await handle(request, env, reply);
    } catch (err) {
      console.error("stream token:", err);
      return reply({ error: "temporarily unavailable" }, 500);
    }
  },
};
