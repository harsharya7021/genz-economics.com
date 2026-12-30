# Comments & Gmail sign-in (Firebase) — setup

Comments and Google (Gmail) login run on Firebase. Until you add your keys the
site shows a friendly placeholder; everything else works. ~10 minutes:

1. **Create a project** at https://console.firebase.google.com → Add project.
2. **Register a Web app** (the `</>` icon). Copy the `firebaseConfig` object.
3. Paste it into **`assets/js/firebase-config.js`** (replace the empty `window.GZE_FIREBASE`).
4. **Authentication → Sign-in method → enable Google.** Under *Settings →
   Authorized domains*, add `genz-economics.com` (and `localhost` for testing).
5. **Firestore Database → Create database** (Production mode). A `comments`
   collection is created automatically on the first post.
6. **Firestore rules** — publish `firestore.rules` from this repo, below.

That's it: sign-in, comments and the weekly question's discussion go live. Each question is
its own thread, so the archive keeps every past discussion.

---

## The rules live in the repo, not the console

**`firestore.rules` is the source of truth**, and it holds every collection the site uses:
`comments`, `tickets` (the feedback form), `wage_watch` and `wage_watch_findings_list`.
**Firestore replaces the entire ruleset on each deploy**, so pasting one collection's block
into the console silently switches the others off.

Edit `firestore.rules`, then **double-click `deploy-firestore-rules.command`**. It lists the
collections it is about to cover, asks, and deploys. No CLI? It prints the console address;
paste the file's whole contents there.

Who may write is decided by `member()` at the top of the file: Google sign-in, a verified
address, ISB or the owner. Feedback is the one exception, open to signed-out visitors.

### The Wage Watch collection

`wage_watch` is a **write-only letterbox**: create is allowed, read/update/delete
are all denied to clients. Two deliberate properties:

- **Members write.** The web apiKey and project id are public by design, so an open
  create rule would let anyone on the internet fill the dataset.
- **Anonymous once written.** The rule's `hasOnly()` allow-list contains no `uid`,
  `name` or `email` — so a submission carrying identity is *rejected by the
  database*. The page promises "no name, no email, no account id stored, ever";
  this is what makes that promise enforceable rather than merely stated. Even a bug
  in `wage-watch.js` could not write an identifier.

Exports run from the Firebase console or the Admin SDK, never from the browser.
