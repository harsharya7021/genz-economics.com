// firestore.rules, tried from outside, on Google's own emulator (needs Java 25 or newer):
//   npx firebase-tools emulators:exec --only firestore --project demo-gze \
//     "node --test tests/firestore-rules.test.mjs"
import test from "node:test";
import assert from "node:assert/strict";

const HOST = process.env.FIRESTORE_EMULATOR_HOST;
const opts = { skip: !HOST && "start it through the Firestore emulator" };
const DB = "projects/demo-gze/databases/(default)/documents";
const NOW = Symbol("the server's clock");

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
/* the emulator reads the claims and doesn't check signatures */
const signedIn = (claims = {}, provider = "google.com") => {
  const s = Math.floor(Date.now() / 1000);
  return `${b64({ alg: "none", typ: "JWT" })}.${b64({
    aud: "demo-gze", iss: "https://securetoken.google.com/demo-gze", sub: "uid-1", user_id: "uid-1", iat: s, exp: s + 3600,
    name: "Asha Rao", email: "asha@pgp.isb.edu", email_verified: true, firebase: { sign_in_provider: provider }, ...claims,
  })}.`;
};
const value = (v) => typeof v === "string" ? { stringValue: v } : Number.isInteger(v) ? { integerValue: String(v) }
  : typeof v === "boolean" ? { booleanValue: v } : { mapValue: { fields: {} } };

async function call(path, token, body, method = "POST") {
  const res = await fetch(`http://${HOST}/v1/${path}`, { method, body: body && JSON.stringify(body),
    headers: { "content-type": "application/json", ...(token ? { authorization: "Bearer " + token } : {}) } });
  if (res.status !== 200 && res.status !== 403) throw new Error(`${res.status}: ${await res.text()}`);
  return res.status === 200;
}
let n = 0;
/* true when the write is accepted */
function write(where, data, token) {
  const plain = Object.entries(data).filter(([, v]) => v !== NOW), clock = Object.keys(data).filter((k) => data[k] === NOW);
  return call(`${DB}:commit`, token, { writes: [{
    update: { name: `${DB}/${where.includes("/") ? where : where + "/doc" + ++n}`, fields: Object.fromEntries(plain.map(([k, v]) => [k, value(v)])) },
    updateTransforms: clock.map((k) => ({ fieldPath: k, setToServerValue: "REQUEST_TIME" })),
  }] });
}
const remove = (where, token) => call(`${DB}:commit`, token, { writes: [{ delete: `${DB}/${where}` }] });
const read = (where, token) => call(`${DB}/${where}`, token, undefined, "GET");

const PHOTO = "https://lh3.googleusercontent.com/a/ACg8ocK=s96-c";
const comment = { thread: "weekly-12", uid: "uid-1", name: "Asha Rao", photo: PHOTO, text: "Why not 5%?", createdAt: NOW };
const ticket = { type: "bug", message: "The slider sticks.", name: "", email: "", page: "/bil/", url: "https://genz-economics.com/bil/", ua: "Mozilla/5.0", status: "new", createdAt: NOW };
const report = { vantage: "employee", sector: "Domestic & informal work", tier: "metro", band: "10-20", wages: "higher", hike: "5-7", reservation: "10", threshold: "10",
  productivity: "same", attrition: "low", vendors: "higher", prices: "higher", basket: "food", gender: "", note: "", month: "2026-12" };

test("a member can comment, as themselves or as Anon", opts, async () => {
  assert.ok(await write("comments", comment, signedIn()));
  assert.ok(await write("comments", { ...comment, name: "Anon", photo: "" }, signedIn({ name: undefined })));
  assert.ok(await write("comments", comment, signedIn({ email: "harsharya7021@gmail.com" })));
  assert.ok(await write("comments", { ...comment, text: "x".repeat(1999) }, signedIn({ email: "Asha@ISB.edu" })));
});

test("nobody else can write a comment, a report or a subscription", opts, async () => {
  const outsiders = {
    "signed out": undefined,
    "a Gmail account": signedIn({ email: "someone@gmail.com" }),
    "a look-alike domain": signedIn({ email: "someone@notisb.edu" }),
    "an address with isb.edu in the middle": signedIn({ email: "a@isb.edu.example.com" }),
    "an unverified address": signedIn({ email_verified: false }),
    "a password account": signedIn({}, "password"),
  };
  for (const [who, token] of Object.entries(outsiders)) {
    assert.ok(!(await write("comments", comment, token)), who);
    assert.ok(!(await write("wage_watch", report, token)), who);
    assert.ok(!(await write("wage_watch_findings_list/uid-1", { email: "asha@pgp.isb.edu", month: "2026-12" }, token)), who);
  }
});

test("a comment can't borrow a name or an account, break the page, or jump the queue", opts, async () => {
  for (const [what, change] of Object.entries({
    "another name": { name: "Prasanna Tantri" }, "another account": { uid: "uid-2" }, "a name that isn't text": { name: 7 },
    "a photo from elsewhere": { photo: "https://elsewhere.com/pixel.gif" }, "an empty text": { text: "" }, "a very long text": { text: "x".repeat(2000) },
    "an extra field": { pinned: true }, "its own date": { createdAt: "2020-01-01" },
  })) assert.ok(!(await write("comments", { ...comment, ...change }, signedIn())), what);
});

test("comments are public to read, and only their author can delete them", opts, async () => {
  assert.ok(await write("comments/mine", comment, signedIn()));
  assert.ok(await read("comments/mine"));
  assert.ok(!(await write("comments/mine", { ...comment, text: "edited" }, signedIn())), "no editing");
  assert.ok(!(await remove("comments/mine", signedIn({ sub: "uid-2", user_id: "uid-2" }))));
  assert.ok(!(await remove("comments/mine")));
  assert.ok(await remove("comments/mine", signedIn()));
});

test("anyone can send feedback, within limits; nobody can read it back", opts, async () => {
  assert.ok(await write("tickets/one", ticket));
  assert.ok(await write("tickets", { ...ticket, uid: "uid-1", name: "Asha Rao", email: "asha@pgp.isb.edu" }, signedIn()));
  assert.ok(!(await read("tickets/one", signedIn())));
  for (const [what, change] of Object.entries({
    "someone else's account": { uid: "uid-1" }, "an empty message": { message: "" }, "a huge message": { message: "x".repeat(5001) },
    "an unknown type": { type: "advert" }, "a status of its own": { status: "done" }, "an extra field": { admin: true },
  })) assert.ok(!(await write("tickets", { ...ticket, ...change })), what);
});

test("a wage report is accepted without identity, and refused with it", opts, async () => {
  assert.ok(await write("wage_watch/r", report, signedIn()));
  assert.ok(await write("wage_watch", { ...report, ts: NOW }, signedIn()), "the page as it was before December 2026");
  assert.ok(!(await read("wage_watch/r", signedIn())));
  for (const [what, change] of Object.entries({
    uid: { uid: "uid-1" }, email: { email: "asha@pgp.isb.edu" }, name: { name: "Asha" }, "a made-up month": { month: "2026-13" },
    "a number for an answer": { wages: 7 }, "a long answer": { sector: "x".repeat(61) }, "a long note": { note: "x".repeat(601) },
  })) assert.ok(!(await write("wage_watch", { ...report, ...change }, signedIn())), what);
});

test("people can put only their own address on the findings list", opts, async () => {
  const mine = { email: "asha@pgp.isb.edu", month: "2026-12" };
  assert.ok(await write("wage_watch_findings_list/uid-1", mine, signedIn()));
  assert.ok(await write("wage_watch_findings_list/uid-1", { ...mine, ts: NOW }, signedIn()), "again, from the older page");
  assert.ok(!(await write("wage_watch_findings_list/uid-2", mine, signedIn())));
  assert.ok(!(await write("wage_watch_findings_list/uid-1", { ...mine, email: "dean@isb.edu" }, signedIn())));
  assert.ok(!(await read("wage_watch_findings_list/uid-1", signedIn())));
});

test("everything else is closed", opts, async () => {
  assert.ok(!(await write("anything", { a: 1 }, signedIn({ email: "harsharya7021@gmail.com" }))));
  assert.ok(!(await read("anything/x", signedIn())));
});
