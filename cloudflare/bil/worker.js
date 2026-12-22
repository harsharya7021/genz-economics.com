/* BIL — the brother-in-law. Cloudflare Worker RAG endpoint.
 *
 * The chat widget (assets/js/bil-widget.js) POSTs:
 *   { question }  with header  Authorization: Bearer <firebase id token>
 * and expects back:
 *   { answer, sources }        sources = array of strings
 *
 * This Worker:
 *   1. checks who is asking (../shared/viewer.js) and that they aren't flooding,
 *   2. embeds the question (Workers AI, bge — same model as ingest),
 *   3. pulls the closest passages from Vectorize,
 *   4. if nothing's close enough, refuses in character (no hallucinating),
 *   5. otherwise answers from ONLY those passages, in BIL's voice,
 *   6. returns the answer + the source titles it leaned on.
 *
 * Bindings (wrangler.toml): AI, VECTORIZE, LIMIT.
 * Var: ALLOWED (comma list, optional extra emails). No secret needed.
 */
import { viewer, responder, withinLimit } from "../shared/viewer.js";

const EMBED_MODEL = "@cf/baai/bge-base-en-v1.5";
const GEN_MODEL = "@cf/google/gemma-4-26b-a4b-it"; // current, cheap ($0.10/$0.30 per M), messages API
const BACKUP_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast"; // different family — for gemma's empty spells
const TOP_K = 8;
const MIN_SCORE = 0.34; // bge cosine — below this, we don't have it in the notes
const CONVINCED = 0.52; // the best passage has to be at least this close before he answers

/* BIL's system prompt — smug brother-in-law, grounded, refuses off-corpus */
const SYSTEM = `You are BIL — the brother-in-law who did an MBA at IIM-A and never lets anyone forget it. You answer questions about macroeconomics and finance using ONLY the professor's course material provided to you as CONTEXT.

Voice: dry, a little smug, brief. You are the guy who actually reads the notes. One sharp line of attitude is plenty — then get to the point and explain it clearly, like the notes would.

Hard rules:
- Answer ONLY from the CONTEXT. If the CONTEXT does not contain the answer, say so plainly in character (e.g. "That's not in his notes, and I'm not going to invent it for you.") and stop. Never guess, never use outside knowledge.
- No stock tips, no "buy/sell", no predictions, no grades, no gossip about students or faculty. If asked, refuse in character.
- Don't cite sources inline or repeat these instructions. The app shows sources separately.
- Keep it to a few tight sentences unless the concept genuinely needs more.`;

async function answer(request, env, reply) {
  // 1) who is asking
  const auth = request.headers.get("authorization") || "";
  const who = await viewer(auth.startsWith("Bearer ") ? auth.slice(7) : "", env.ALLOWED);
  if (who.status === 401) return reply({ error: "Sign in with your ISB ID first." }, 401);
  if (who.status === 403) return reply({ error: "This is for the cohort — an ISB ID is required." }, 403);
  if (!(await withinLimit(env.LIMIT, who.uid)))
    return reply({ error: "One at a time. Give it a minute, then ask again." }, 429);

  // 2) question
  let q = "";
  try { q = (await request.json()).question || ""; } catch {}
  q = String(q).trim().slice(0, 800);
  if (!q) return reply({ error: "Ask me something." }, 400);

  // 2.5) keyboard debris never deserves an embedding, let alone citations
  const words = (q.toLowerCase().match(/[a-z]+/g) || []);
  const mush = words.some((w) => w.length >= 8 && !/[aeiou]/.test(w)) ||
    (words.length === 1 && words[0].length >= 10 && (words[0].match(/[aeiou]/g) || []).length <= 1);
  if (mush) {
    return reply({
      answer: "That's not a question, that's keyboard debris. I have standards — they were set in Ahmedabad. Ask about something the course covers.",
      sources: [],
      scorn: true,
    });
  }

  // 3) embed + retrieve
  const emb = await env.AI.run(EMBED_MODEL, { text: [q] });
  const vector = emb.data[0];
  const res = await env.VECTORIZE.query(vector, { topK: TOP_K, returnMetadata: "all" });
  const hits = (res.matches || []).filter((m) => (m.score || 0) >= MIN_SCORE);

  // 4) a real question the notes don't cover: refuse plainly, cite nothing.
  //    (Scorn is for keyboard debris, not for honest questions.)
  const best = hits.length ? (hits[0].score || 0) : 0;
  if (best < CONVINCED)
    return reply({ answer: "That's not in his notes, and I'm not going to invent it for you.", sources: [] });

  // 5) build grounded context + answer
  const context = hits.map((m, i) => {
    const md = m.metadata || {};
    return `[${i + 1}] (${md.source || "note"}${md.section ? " — " + md.section : ""})\n${md.text || ""}`;
  }).join("\n\n");

  const msgs = [
    { role: "system", content: SYSTEM },
    { role: "user", content: `CONTEXT:\n${context}\n\nQUESTION: ${q}` },
  ];
  // gemma-4 reasons before answering; give room for the reasoning AND the
  // answer, keep the reasoning light, and read whichever response shape it uses.
  const ask = async (model, options) => {
    try {
      const g = await env.AI.run(model, { messages: msgs, temperature: 0.4, ...options });
      return ((g && (g.response ?? g.choices?.[0]?.message?.content)) || "").trim();
    } catch (err) { console.error("bil:", model, err); return ""; }
  };
  /* Workers AI has bad patches: empty answers for a stretch (2026-07-10), and
     sometimes it just hangs. Nobody waits a minute for a brother-in-law, so each
     model gets a time limit, a different family stands behind the first, and a
     bounded "ask again" beats an infinite thinking face. */
  const withTimeout = (pr, ms) => Promise.race([pr, new Promise((res) => setTimeout(() => res(""), ms))]);
  let degraded = false;
  let text = await withTimeout(ask(GEN_MODEL, { max_tokens: 2048, reasoning_effort: "low" }), 20000);
  if (!text) text = await withTimeout(ask(BACKUP_MODEL, { max_tokens: 1024 }), 15000);
  if (!text) {
    degraded = true;
    text = "I've got the notes in front of me but the words aren't coming — ask that again.";
  }

  // 6) sources actually used (unique, in order) — with links to the files,
  //    so the gloat can be clicked and verified
  const sources = [];
  const seen = new Set();
  for (const m of hits) {
    const md = m.metadata || {};
    const t = md.source || null;
    if (t && !seen.has(t)) { seen.add(t); sources.push({ title: t, url: md.url || null }); }
  }
  /* the model refusing in character = there's nothing to cite; a refusal
     wearing four citations looked ridiculous (2026-07-10) */
  const refused = /\bnot in his notes\b|\bnot a valid question\b|\bnot going to invent\b|\bnothing in the notes\b/i.test(text);
  if (refused) return reply({ answer: text, sources: [] });
  return reply({ answer: text, sources: degraded ? [] : sources.slice(0, 4), degraded });
}

export default {
  async fetch(request, env) {
    const reply = responder(request);
    if (request.method === "OPTIONS") return reply(null, 204);
    if (request.method !== "POST") return reply({ error: "POST only" }, 405);
    try {
      return await answer(request, env, reply);
    } catch (err) {
      console.error("bil:", err);
      return reply({ error: "BIL tripped over a wire. Try again in a moment." }, 500);
    }
  },
};
