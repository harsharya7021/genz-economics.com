// The three Cloudflare Workers, run in Node with real cryptography and a fake
// network.   node --test tests/workers.test.mjs
import test, { beforeEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import stream from "../cloudflare/stream-signed-urls/worker.js";
import bil from "../cloudflare/bil/worker.js";
import broker from "../cloudflare/decap-oauth/worker.js";
import { emailAllowed } from "../cloudflare/shared/viewer.js";

const SITE = "https://genz-economics.com";
const RSA = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) };
const b64url = (x) => Buffer.from(x).toString("base64url");

/* Google, in miniature: signing keys, their public list, and an outage switch */
const google = { kid: "k1", pairs: {}, published: ["k1"], down: false, asked: 0 };
for (const kid of ["k1", "k2", "forged"]) google.pairs[kid] = await crypto.subtle.generateKey(RSA, true, ["sign", "verify"]);
const github = { calls: [], reply: { access_token: "gho_secret" } };
globalThis.fetch = async (url, init) => {
  if (String(url).includes("securetoken")) {
    google.asked++;
    if (google.down) return new Response("", { status: 503 });
    const keys = await Promise.all(google.published.map(async (kid) => ({ ...(await crypto.subtle.exportKey("jwk", google.pairs[kid].publicKey)), kid })));
    return Response.json({ keys }, { headers: { "cache-control": "public, max-age=19000" } });
  }
  if (String(url).includes("github.com/login/oauth/access_token")) { github.calls.push(JSON.parse(init.body)); return Response.json(github.reply); }
  throw new Error("unexpected request: " + url);
};
console.error = () => {};
beforeEach(() => { google.published = ["k1"]; google.down = false; github.calls = []; github.reply = { access_token: "gho_secret" }; });

const now = () => Math.floor(Date.now() / 1000);
async function idToken(claims = {}, { kid = "k1", signWith = kid, header = {} } = {}) {
  const h = b64url(JSON.stringify({ alg: "RS256", kid, ...header }));
  const p = b64url(JSON.stringify({
    aud: "genz-economics", iss: "https://securetoken.google.com/genz-economics", sub: "uid-1", iat: now() - 10, exp: now() + 3600,
    email: "student@pgp.isb.edu", email_verified: true, firebase: { sign_in_provider: "google.com" }, ...claims,
  }));
  const sig = await crypto.subtle.sign(RSA.name, google.pairs[signWith].privateKey, new TextEncoder().encode(h + "." + p));
  return `${h}.${p}.${b64url(sig)}`;
}

/* ── the video gate ─────────────────────────────────────────── */
const VIDEO = "7449fff83a648c9af7bf3ccaf8a68ff5";
const streamKey = await crypto.subtle.generateKey(RSA, true, ["sign", "verify"]);
const pem = `-----BEGIN PRIVATE KEY-----\n${Buffer.from(await crypto.subtle.exportKey("pkcs8", streamKey.privateKey)).toString("base64")}\n-----END PRIVATE KEY-----`;
const STREAM = { STREAM_SIGNING_KEY_ID: "key-id", STREAM_SIGNING_KEY_PEM: Buffer.from(pem).toString("base64") };
const watch = (token, env = STREAM, uid = VIDEO, origin = SITE) =>
  stream.fetch(new Request("https://w/", { method: "POST", headers: { origin }, body: JSON.stringify({ idToken: token, uid }) }), env);

test("a signed-in ISB viewer gets a token for that one video, for four hours", async () => {
  const res = await watch(await idToken());
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("access-control-allow-origin"), SITE);
  const [h, p, s] = (await res.json()).token.split(".");
  assert.ok(await crypto.subtle.verify(RSA.name, streamKey.publicKey, Buffer.from(s, "base64url"), Buffer.from(h + "." + p)), "Cloudflare would accept it");
  const claims = JSON.parse(Buffer.from(p, "base64url"));
  assert.equal(claims.sub, VIDEO);
  assert.equal(claims.downloadable, false);
  assert.ok(Math.abs(claims.exp - now() - 4 * 3600) < 5);
});

for (const [name, make, status] of [
  ["an unverified address", () => idToken({ email_verified: false }), 403],
  ["an address typed in by hand (password sign-up)", () => idToken({ firebase: { sign_in_provider: "password" } }), 403],
  ["a Gmail account", () => idToken({ email: "someone@gmail.com" }), 403],
  ["a look-alike domain", () => idToken({ email: "someone@notisb.edu" }), 403],
  ["another project's token", () => idToken({ aud: "other", iss: "https://securetoken.google.com/other" }), 401],
  ["an expired token", () => idToken({ exp: now() - 120 }), 401],
  ["a token signed with someone else's key", () => idToken({}, { signWith: "forged" }), 401],
  ["an unsigned token", async () => (await idToken({}, { header: { alg: "none" } })).replace(/[^.]+$/, ""), 401],
  ["an altered token", async () => { const [h, , s] = (await idToken({ email: "a@gmail.com" })).split("."); const p = (await idToken()).split(".")[1]; return `${h}.${p}.${s}`; }, 401],
  ["no token", () => "nonsense", 401],
]) test(`refused: ${name}`, async () => {
  const token = await make();
  const res = await watch(token);
  assert.equal(res.status, status);
  assert.equal((await res.json()).token, undefined);
  assert.equal(res.headers.get("access-control-allow-origin"), SITE, "the page can read why");
  assert.equal((await ask("What is the repo rate?", {}, token)).status, status, "BIL applies the same rule");
});

test("the page, the Workers and the database agree on who belongs", () => {
  const read = (f) => fs.readFileSync(new URL("../" + f, import.meta.url), "utf8");
  const page = { window: {} };
  vm.runInNewContext(read("assets/js/firebase-config.js"), page);
  const [, pattern, owner] = /matches\('([^']*isb[^']*)'\)\s*\|\| request\.auth\.token\.email\.lower\(\) == '([^']+)'/.exec(read("firestore.rules"));
  const rules = (e) => new RegExp(`^(?:${pattern})$`).test(e.toLowerCase()) || e.toLowerCase() === owner;
  for (const [address, welcome] of Object.entries({
    "a@isb.edu": true, "A.B@PGP.ISB.EDU": true, "b@fpm.isb.edu": true, "harsharya7021@gmail.com": true,
    "a@gmail.com": false, "a@notisb.edu": false, "a@isb.edu.example.com": false, "a@isb-edu.com": false, "harsharya7021@gmail.com.example.com": false,
  })) {
    assert.equal(page.window.GZE_emailAllowed(address), welcome, "page: " + address);
    assert.equal(emailAllowed(address), welcome, "Workers: " + address);
    assert.equal(rules(address), welcome, "database: " + address);
  }
  for (const odd of ["", null, "@isb.edu", "a b@isb.edu"]) assert.ok(!emailAllowed(odd), String(odd));
  assert.ok(emailAllowed("guest@x.com", "guest@x.com, other@y.com"));
});

test("Google changing its keys is picked up; made-up key ids don't cause a flood", async (t) => {
  await watch(await idToken());
  t.mock.timers.enable({ apis: ["Date"], now: Date.now() + 61_000 });
  google.published = ["k1", "k2"];
  assert.equal((await watch(await idToken({}, { kid: "k2" }))).status, 200);
  const asked = google.asked;
  for (let i = 0; i < 5; i++) assert.equal((await watch(await idToken({}, { kid: "made-up-" + i, signWith: "forged" }))).status, 401);
  assert.equal(google.asked, asked);
});

test("trouble inside still gives the page a readable answer", async () => {
  assert.equal((await watch(await idToken(), {})).status, 503);
  assert.equal((await watch(await idToken(), STREAM, "../../etc")).status, 400);
  const broken = await watch(await idToken(), { ...STREAM, get STREAM_SIGNING_KEY_ID() { throw new Error("boom"); } });
  assert.equal(broken.status, 500);
  assert.equal(broken.headers.get("access-control-allow-origin"), SITE);
  assert.doesNotMatch(await broken.text(), /boom/);
  assert.equal((await watch(await idToken(), STREAM, VIDEO, "https://elsewhere.com")).headers.get("access-control-allow-origin"), null);
  assert.equal((await watch(await idToken(), { ...STREAM, LIMIT: { limit: async () => ({ success: false }) } })).status, 429);
});

/* ── BIL ────────────────────────────────────────────────────── */
const passage = (score, n = 1) => ({ score, metadata: { source: "Session " + n, url: `/s${n}/`, text: "The real rate is nominal minus expected inflation." } });
const model = (score, answers = ["Nominal minus expected inflation."]) => {
  const ran = [];
  return { ran, AI: { run: async (m, input) => {
    if (input.text) return { data: [[0.1]] };
    ran.push(m); const a = answers[ran.length - 1];
    if (a instanceof Error) throw a;
    return { response: a };
  } }, VECTORIZE: { query: async () => ({ matches: score ? [1, 2, 3, 4, 5, 6].map((n) => passage(score, n)) : [] }) } };
};
const ask = async (question, env = {}, token) => bil.fetch(new Request("https://b/", {
  method: "POST", headers: { origin: SITE, authorization: "Bearer " + (token ?? (await idToken())) }, body: JSON.stringify({ question }) }), env);

test("BIL answers from the notes and names at most four sources", async () => {
  const j = await (await ask("What is the real rate?", model(0.7))).json();
  assert.equal(j.answer, "Nominal minus expected inflation.");
  assert.equal(j.sources.length, 4);
  assert.deepEqual(j.sources[0], { title: "Session 1", url: "/s1/" });
});

test("BIL keeps the insult for gibberish, and declines honest questions plainly", async () => {
  const mush = await (await ask("sdfkjhgsdkfjhg", model(0.7))).json();
  assert.equal(mush.scorn, true);
  for (const env of [model(0), model(0.45)]) {
    const j = await (await ask("Who won the World Cup in 2011?", env)).json();
    assert.ok(!j.scorn); assert.deepEqual(j.sources, []); assert.doesNotMatch(j.answer, /debris/); assert.equal(env.ran.length, 0);
  }
  const refused = await (await ask("Which stock should I buy?", model(0.7, ["That's not in his notes."]))).json();
  assert.ok(!refused.scorn); assert.deepEqual(refused.sources, []);
});

test("BIL falls back when a model fails, and says so when both do", async () => {
  const one = model(0.7, [new Error("capacity"), "From the backup."]);
  assert.equal((await (await ask("What is the real rate?", one)).json()).answer, "From the backup.");
  assert.equal(new Set(one.ran).size, 2);
  const both = await (await ask("What is the real rate?", model(0.7, ["", ""]))).json();
  assert.equal(both.degraded, true); assert.deepEqual(both.sources, []);
  const down = await ask("What is the real rate?", { AI: { run: async () => { throw new Error("secret detail"); } } });
  assert.equal(down.status, 500);
  assert.doesNotMatch(await down.text(), /secret detail/);
  assert.equal((await ask("What is the real rate?", { ...model(0.7), LIMIT: { limit: async () => ({ success: false }) } })).status, 429);
});

/* ── the editor's sign-in broker ────────────────────────────── */
const BROKER = "https://gze-decap-oauth.example.workers.dev";
const CMS = { GITHUB_CLIENT_ID: "id", GITHUB_CLIENT_SECRET: "secret" };
const visit = (path, cookie, env = CMS) => broker.fetch(new Request(BROKER + path, { headers: cookie ? { cookie } : {} }), env);
async function begin() {
  const res = await visit("/auth?provider=github");
  return { res, to: new URL(res.headers.get("location")), cookie: res.headers.get("set-cookie").split(";")[0] };
}
/* run the page's own script with a stand-in window opened by `origin` */
async function handover(res, origin) {
  const script = /<script[^>]*>([\s\S]*)<\/script>/.exec(await res.text())[1];
  const sent = []; let listener;
  const opener = { postMessage: (data, target) => sent.push({ data, target }) };
  const window = { opener, close() {}, addEventListener: (_, f) => { listener = f; }, removeEventListener() {} };
  vm.runInNewContext(script, { window, setTimeout: (f) => f() });
  listener({ data: "authorizing:github", origin });
  return sent;
}

test("the editor gets its token, with no more access than it needs", async () => {
  const { res, to, cookie } = await begin();
  assert.equal(res.status, 302);
  assert.equal(to.searchParams.get("scope"), "public_repo");
  assert.match(res.headers.get("set-cookie"), /HttpOnly; Secure; SameSite=Lax/);
  const back = await visit(`/callback?code=abc&state=${to.searchParams.get("state")}`, cookie);
  assert.match(back.headers.get("set-cookie"), /Max-Age=0/);
  assert.equal(github.calls[0].code, "abc");
  const sent = await handover(back, SITE);
  assert.ok(sent.some((m) => m.data === 'authorization:github:success:{"token":"gho_secret","provider":"github"}' && m.target === SITE));
});

test("any other page that opened the window gets nothing", async () => {
  for (const origin of ["https://elsewhere.com", "https://genz-economics.com.elsewhere.com", "null"]) {
    const { to, cookie } = await begin();
    const sent = await handover(await visit(`/callback?code=abc&state=${to.searchParams.get("state")}`, cookie), origin);
    assert.ok(!JSON.stringify(sent).includes("gho_secret"), origin);
    assert.ok(sent.every((m) => m.target !== "*" && /genz-economics\.com$/.test(m.target)));
  }
});

test("a callback that didn't start here never reaches GitHub", async () => {
  const { to, cookie } = await begin();
  const state = to.searchParams.get("state");
  for (const [path, c] of [["/callback?code=abc", cookie], [`/callback?code=abc&state=${state}`, ""], ["/callback?code=abc&state=other", cookie]])
    assert.equal((await visit(path, c)).status, 403);
  assert.equal(github.calls.length, 0);
});

test("an odd error message can't break out of the page", async () => {
  github.reply = { error: "bad", error_description: '</script><script>alert(1)</script>' };
  const { to, cookie } = await begin();
  const html = await (await visit(`/callback?code=abc&state=${to.searchParams.get("state")}`, cookie)).text();
  assert.equal(html.match(/<script/g).length, 1);
  assert.equal((await visit("/auth", "", {})).status, 503);
});
