// What a reader can do, checked in a real browser against the built site.
//   SITE_DIR=_site node --test tests/browser.test.mjs
// Needs playwright-core and Chrome (the check workflow provides both). Firebase
// and the Workers are replaced by stand-ins, so nothing here touches live data.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { serve } from "./serve.mjs";
import { stub } from "./fixtures/firebase-stub.mjs";

const { chromium } = await import(process.env.PLAYWRIGHT || "playwright-core");
const DIR = process.env.SITE_DIR || "_site";
const VIDEO = "/2026/08/the-quiet-print-crisis-money-without-a-crisis/"; // a session with a recording
let site, browser;

before(async () => {
  site = await serve(DIR);
  browser = await chromium.launch(process.env.CI ? { channel: "chrome" } : {});
});
after(async () => { await browser?.close(); site?.close(); });

async function visit(t, options = {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 860 }, reducedMotion: "reduce", ...options });
  t.after(() => context.close());
  context.setDefaultTimeout(10000);
  const js = (route, body) => route.fulfill({ contentType: "text/javascript", headers: { "access-control-allow-origin": "*" }, body });
  await context.route(/^https?:\/\/(?!127\.0\.0\.1)/, (route) => {
    const url = route.request().url();
    const sdk = /firebasejs\/[\d.]+\/firebase-(app|auth|firestore)\.js/.exec(url);
    if (sdk) return js(route, stub[sdk[1]]);
    const json = (body) => route.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" }, body: JSON.stringify(body) });
    if (url.includes("gze-stream-token")) return json({ token: "signed-token", expiresIn: 14400 });
    if (url.includes("gze-bil")) return json({ answer: "Real minus nominal.", sources: [{ title: "Session 9", url: "/x/" }] });
    if (url.includes("cloudflarestream.com")) return route.fulfill({ contentType: "text/html", body: "video" });
    return route.abort();
  });
  const page = await context.newPage();
  page.errors = [];
  page.on("pageerror", (e) => page.errors.push(e.message));
  page.open = async (p) => { await page.goto(site.url + p); await page.waitForFunction(() => !document.documentElement.classList.contains("gze-auth-pending")); };
  page.fb = (change) => page.evaluate((c) => { Object.assign((window.__fb ||= { apps: [], popups: 0, redirects: 0, writes: [] }), c); return window.__fb; }, change || {});
  return page;
}
const signIn = async (page) => { await page.click("#gzeAcctBtn"); await page.click("#gzeAcctOut"); await page.waitForSelector("body.site-signed-in"); };

test("one sign-in opens everything: video, BIL, comments, the survey, feedback", async (t) => {
  const page = await visit(t);
  await page.open(VIDEO);
  await signIn(page);
  await page.waitForSelector(".lecture-unlocked iframe");
  assert.equal((await page.fb()).popups, 1);

  await page.open("/bil/");
  await page.waitForSelector("#bilChat:not([hidden])");
  await page.open("/discussions/");
  await page.waitForSelector(".cmt-input");
  await page.open("/wage-watch/");
  await page.waitForFunction(() => /^Signed in/.test(document.querySelector("[data-ww-auth-copy]").textContent));
  await page.click("[data-feedback-open]");
  await page.fill(".fb-msg", "The chart is cut off");
  await page.click(".fb-send");
  await page.waitForSelector(".fb-status.ok");
  const fb = await page.fb();
  assert.equal(fb.popups, 0, "no page after the first asked again");
  assert.deepEqual(fb.apps, ["site"], "one Firebase app per page");
  assert.equal(fb.writes[0].to, "tickets");
  assert.equal(fb.writes[0].data.email, "student@pgp.isb.edu");
});

test("signing out stops the video", async (t) => {
  const page = await visit(t);
  await page.open(VIDEO);
  await signIn(page);
  await page.waitForSelector(".lecture-unlocked iframe");
  await page.click("#gzeAcctBtn"); await page.click("#gzeAcctOut");
  await page.waitForSelector(".lecture-locked");
  assert.equal(await page.locator(".lecture iframe").count(), 0);
});

test("BIL's gate opens one sign-in window, then answers one question at a time", async (t) => {
  const page = await visit(t);
  await page.open("/bil/");
  await page.click("#bilGate [data-gate-signin]");
  await page.waitForSelector("#bilChat:not([hidden])");
  assert.equal((await page.fb()).popups, 1);
  await page.fill("#bilInput", "What is the real rate?");
  await page.evaluate(() => { const f = document.getElementById("bilForm"); f.requestSubmit(); document.getElementById("bilInput").value = "again"; f.requestSubmit(); });
  await page.waitForFunction(() => /Real minus nominal/.test(document.getElementById("bilLog").textContent));
  assert.equal(await page.locator(".bil-me").count(), 1);
});

test("closing the sign-in window says so and leaves the page where it is", async (t) => {
  const page = await visit(t);
  await page.open(VIDEO);
  await page.fb({ next: { error: "auth/popup-closed-by-user" } });
  await page.click("[data-lecture-signin]");
  await page.waitForFunction(() => /closed before it finished/.test(document.querySelector("[data-lecture-status]").textContent));
  assert.equal((await page.fb()).redirects, 0);
});

test("a non-ISB account is turned away, politely", async (t) => {
  const page = await visit(t);
  await page.open("/");
  await page.fb({ next: { email: "someone@gmail.com" } });
  await page.click("#gzeAcctBtn"); await page.click("#gzeAcctOut");
  await page.waitForSelector(".gze-notice.show");
  assert.match(await page.textContent(".gze-notice"), /ISB-only/);
  assert.equal(await page.locator("body.site-signed-in").count(), 0);
});

test("visitors never see instructions meant for the owner", async (t) => {
  const page = await visit(t);
  await page.open("/about/");
  await page.fb({ denyWrites: true });
  await page.click("[data-feedback-open]");
  await page.fill(".fb-msg", "hello"); await page.click(".fb-send");
  await page.waitForSelector(".fb-status.err");
  assert.doesNotMatch(await page.textContent(".fb-status"), /rule|Firestore|Harsh:/);
});

test("a comment with a broken name cannot blank the thread", async (t) => {
  const page = await visit(t);
  await page.addInitScript(() => { window.__fb = { apps: [], popups: 0, redirects: 0, writes: [], comments: [{ name: 5, photo: {}, text: ["x"] }, { name: "<b>Asha</b>", photo: "", text: "Second comment" }] }; });
  await page.open("/discussions/");
  await page.waitForFunction(() => /Second comment/.test(document.querySelector(".cmt-list")?.textContent || ""));
  assert.equal(await page.locator(".cmt-list b").count(), 0, "names are shown as text, not HTML");
  assert.match(await page.getAttribute("[data-comments]", "data-thread"), /^weekly-\d+$/);
  assert.deepEqual(page.errors, []);
});

test("a comment is signed as the token says, and its author can take it back", async (t) => {
  const page = await visit(t);
  await page.addInitScript(() => { window.__fb = { apps: [], popups: 0, redirects: 0, writes: [], comments: [
    { uid: "uid-1", name: "Test Student", photo: "", text: "Mine" }, { uid: "uid-2", name: "Asha", photo: "", text: "Hers" }] }; });
  await page.open("/discussions/");
  await page.waitForFunction(() => /Hers/.test(document.querySelector(".cmt-list")?.textContent || ""));
  assert.equal(await page.locator(".cmt-del").count(), 0, "signed out: nothing to delete");

  /* the browser remembers an old name and a photo from somewhere else; the token knows better */
  await page.fb({ next: { email: "student@pgp.isb.edu", displayName: "Old Name", tokenName: "Test Student", photoURL: "https://elsewhere.example/me.png" } });
  await page.click(".cmt-signin");
  await page.waitForSelector(".cmt-input");
  await page.fill(".cmt-input", "Why not five per cent?"); await page.click(".cmt-post");
  await page.waitForFunction(() => window.__fb.writes.length === 1);
  const { data } = (await page.fb()).writes[0];
  assert.deepEqual([data.name, data.photo, data.uid, data.thread.split("-")[0]], ["Test Student", "", "uid-1", "weekly"]);

  assert.equal(await page.locator(".cmt-del").count(), 1, "only my own comment can be deleted");
  await page.click(".cmt-del");
  assert.equal((await page.fb()).deletes, undefined, "one press is not enough");
  await page.click(".cmt-del");
  await page.waitForFunction(() => (window.__fb.deletes || []).length === 1);
  assert.deepEqual((await page.fb()).deletes, ["comments/c0"]);
});

test("if sign-in can't load, pages still show their signed-out selves", async (t) => {
  const page = await visit(t);
  await page.route(/firebasejs/, (route) => route.abort());
  await page.goto(site.url + "/discussions/");
  await page.waitForSelector("#gzeAcct:not([hidden])");
  await page.waitForSelector(".cmt-note");
  assert.match(await page.textContent("#gzeAcctFull"), /Not signed in/);
  assert.deepEqual(page.errors, []);
});

test("the Wage Watch points at missing answers, and stores nothing that identifies", async (t) => {
  const page = await visit(t);
  await page.open("/wage-watch/");
  await page.click("[data-ww-signin]");
  await page.waitForSelector("[data-ww-auth].is-ok");
  await page.click(".ww-submit");
  assert.equal(await page.locator(".ww-q.is-missing").count(), 13);
  await page.evaluate(() => document.querySelectorAll('.ww-chips:not([data-ww="gender"])').forEach((g) => g.querySelector("button").click()));
  await page.selectOption('[data-ww="sector"]', { index: 1 });
  assert.equal(await page.locator(".ww-q.is-missing").count(), 0);
  await page.check('[data-ww="findings"]');
  await page.click(".ww-submit");
  await page.waitForSelector("[data-ww-done]:not([hidden])");
  const [report, optIn] = (await page.fb()).writes;
  assert.equal(report.to, "wage_watch");
  assert.ok(!Object.keys(report.data).some((k) => /^(uid|name|email|ts|createdAt)$/.test(k)), Object.keys(report.data).join());
  assert.doesNotMatch(JSON.stringify(report.data), /isb\.edu|uid-1|Test Student/);
  assert.match(report.data.month, /^\d{4}-\d{2}$/);
  assert.deepEqual(Object.keys(optIn.data).sort(), ["email", "month"]);
});

test("the quiz can be restarted, and flashcards replayed", async (t) => {
  const page = await visit(t);
  await page.open("/question-bank/");
  await page.click(".qb-opt >> nth=0");
  await page.click("#qbRestart");
  await page.click(".qb-opt >> nth=0");
  assert.equal(await page.locator(".qb-opt.correct").count(), 1, "options answer again after a restart");

  await page.open("/study/");
  const total = Number((await page.textContent("#fcCount")).split(" of ")[1].split(" ")[0]);
  for (let i = 0; i < total; i++) { await page.click("#fcShow"); await page.click('[data-grade="good"]'); }
  await page.waitForSelector("#fcEmpty", { state: "visible" });
  await page.click("#fcRestart");
  assert.equal(await page.textContent("#fcCount"), `1 of ${total}`);
});

test("the professor's paper marks an answer, remembers it, and can be challenged", async (t) => {
  const page = await visit(t);
  await page.open("/mock-exam/");
  await page.click("[data-start]");
  const his = await page.getAttribute(".ex-q.is-now", "data-answer");
  await page.keyboard.press(his.toLowerCase());
  assert.equal(await page.textContent(".ex-score"), "1 right");
  await page.click(".ex-q.is-now [data-challenge]");
  await page.waitForFunction(() => /^Question 1 on the professor's paper/.test(document.querySelector(".fb-msg")?.value || ""));
  await page.open("/mock-exam/");
  assert.equal(await page.textContent("[data-start]"), "Carry on from question 1");
  assert.deepEqual(page.errors, []);
});

test("the dosa counter gives the answers he gave in class", async (t) => {
  const page = await visit(t);
  await page.open("/2026/01/exchange-rates-inflation-and-interest-rate-parity/");
  const get = () => page.textContent("[data-get]");
  assert.equal(await get(), "You get half a dosa");
  await page.click('[data-way="back"]');
  assert.equal(await get(), "You get 2 dosas");
  await page.click('[data-set="50,1,50"]');
  assert.equal(await get(), "You get one dosa");
  assert.deepEqual(page.errors, []);
});

test("everything works from the keyboard", async (t) => {
  const page = await visit(t);
  await page.open("/");
  await page.keyboard.press("Tab");
  assert.equal(await page.evaluate(() => document.activeElement.textContent), "Skip to the content");
  await page.keyboard.press("Enter");
  assert.equal(await page.evaluate(() => document.activeElement.id), "main");
  // his line of the day leads to the note it comes from, and the words are really there
  const line = await page.textContent("#profLine blockquote");
  await page.focus("#profLine a"); await page.keyboard.press("Enter");
  await page.waitForURL(/\/20\d\d\/\d\d\/[^/]+\/$/);
  const plain = (t) => t.replace(/[“”"]/g, '"').replace(/[‘’]/g, "'").replace(/\s+/g, " ");
  assert.ok(plain(await page.textContent("main")).includes(plain(line)), `"${line}" is in the note it links to`);
  await page.open("/");
  await page.focus(".pb-cta"); await page.keyboard.press("Enter");
  await page.waitForURL("**/discussions/");

  await page.focus("[data-feedback-open]"); await page.keyboard.press("Enter");
  await page.waitForFunction(() => document.activeElement.classList.contains("fb-msg"));
  for (let i = 0; i < 12; i++) await page.keyboard.press("Tab");
  assert.ok(await page.evaluate(() => !!document.activeElement.closest(".fb-card")), "Tab stays inside the open card");
  await page.keyboard.press("Escape");
  assert.ok(await page.evaluate(() => document.activeElement.hasAttribute("data-feedback-open")), "focus returns to the button");

  await page.open("/reading-room/");
  await signIn(page);
  await page.focus('.rr-folder[data-i="2"]'); await page.keyboard.press("Enter");
  await page.evaluate(() => { window.open = (u) => { window.__opened = u; }; });
  await page.keyboard.press("Enter");
  assert.match(await page.evaluate(() => window.__opened), /^https:\/\/www\.nber\.org\//);
});

test("no page scrolls sideways on a phone, loads a missing file, or throws", async (t) => {
  const page = await visit(t, { viewport: { width: 375, height: 812 } });
  const bad = [];
  page.on("response", (r) => { if (r.status() >= 400 && r.url().startsWith(site.url)) bad.push(`${r.status()} ${r.url().slice(site.url.length)}`); });
  const pages = fs.readdirSync(DIR, { recursive: true }).map(String)
    .filter((f) => f.endsWith("index.html") && !/^(admin|decks)\b/.test(f)).map((f) => "/" + path.dirname(f).replace(/^\.$/, "").split(path.sep).join("/") + "/");
  assert.ok(pages.length > 40, "found the pages");
  for (const p of pages.map((x) => x.replace("//", "/"))) {
    await page.open(p);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (over > 1) bad.push(`${p} is ${over}px too wide`);
    if (p === "/press/2026/") continue; // the New Year edition stands alone, with no site header
    const top = await page.evaluate(() => Math.round(document.querySelector(".site-header").getBoundingClientRect().top + scrollY));
    if (top > 0) bad.push(`${p} header starts ${top}px down`);
  }
  assert.deepEqual([...bad, ...page.errors], []);
});
