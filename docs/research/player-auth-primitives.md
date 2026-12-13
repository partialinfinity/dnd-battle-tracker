# Authenticating Players quantum-resistantly, and routing Player messages upstream

Research for issue #114, part of wayfinder map #113 ("Let the Dungeon Master grant Players Control of Creatures"). Gathered 2026-12-13.

The bar is ADR 0003's: about 128 bits of security against a quantum attacker. That means AES-256 or SHA-256 at 256-bit strength under Grover, or a NIST post-quantum scheme. The relay code cited below is the end-to-end encrypted relay from #110, which is on branch `e2e-share-links` (PR #112) and not yet on `main`. Links are pinned to commit `d915c66`.

## Summary

- **A per-Player symmetric key works today, everywhere, with no dependency.** Use AES-256-GCM, or HMAC-SHA-256 with a 256-bit key. It meets the bar by the same argument ADR 0003 already makes for the Battle Key. Every target browser and Cloudflare Workers has both natively.
- **Native ML-DSA is Chrome-only.** Chrome added it in Chrome 155. Firefox and Safari don't expose it to the Web Crypto API. Workers support it only behind a compatibility flag. To use ML-DSA, Players on Firefox or Safari would need `@noble/post-quantum`: about 10 KB gzipped, pure JavaScript, not independently audited, and not constant-time.
- **Ed25519 and ECDSA are native everywhere but fail the bar.** Shor's algorithm breaks them.
- **ML-DSA buys nothing here.** Signatures matter when someone other than the key's owner must check a message without being able to forge one. Here the Dungeon Master is the only verifier, and already the authority. A MAC key the Dungeon Master shares with each Player is enough.
- **The relay today closes any Player that sends a frame.** To route Player messages to the Dungeon Master only, `onMessage` needs a Player branch with its own size and rate limits that forwards to `this.dungeonMaster()` and never to the Players' loop. The Dungeon Master client also has to stop treating every inbound frame as relay JSON. The change is small, and the relay still never needs a key.

## 1. Primitives

### ML-DSA (FIPS 204)

| Where | Status | Source |
|---|---|---|
| Spec | ML-DSA for `crypto.subtle` is defined in the WICG **"Modern Algorithms in the Web Cryptography API"**, a *Draft Community Group Report* (23 October 2026). It is "not a W3C Standard nor is it on the W3C Standards Track". It also adds ML-KEM, SLH-DSA, ChaCha20-Poly1305 and SHA-3, among others. | https://wicg.github.io/webcrypto-modern-algos/ |
| Chrome | Intent to Ship, 2 September 2026: ML-DSA-44/65/87, ML-KEM-768/1024, ChaCha20-Poly1305 and X-Wing (Finch `WebCryptoPQC`, flag `webcrypto-pqc`). Firefox and WebKit positions: neutral. The intent targeted 154, but MDN's browser-compat-data records the new `SubtleCrypto` members (`supports()`, `getPublicKey()`, encapsulate/decapsulate) as Chrome **155**, and the Chrome 155 beta post (16 September 2026) lists ML-DSA (44, 65, 87). | http://www.mail-archive.com/blink-dev@chromium.org/msg17349.html ; https://developer.chrome.com/blog/chrome-155-beta ; https://raw.githubusercontent.com/mdn/browser-compat-data/main/api/SubtleCrypto.json |
| Firefox | No ML-DSA in the Web Crypto API. Firefox 157 (29 September 2026) added only **ML-KEM**, behind `dom.webcrypto.encapsulation.enabled` (on by default in Nightly only). Browser-compat-data shows the modern-algorithms members as Firefox "preview". | https://developer.mozilla.org/en-US/Firefox/Releases/157 |
| Safari | No ML-DSA in the Web Crypto API. Browser-compat-data has no Safari version for any modern-algorithms member. | (browser-compat-data, above) |
| Cloudflare Workers | ML-DSA-44/65/87 for sign, verify, generateKey, importKey and exportKey, **behind the `webcrypto_modern_algorithms` compatibility flag**, which "enables a subset of the evolving" draft. This repo's `wrangler.jsonc` doesn't set the flag. Announced 1 October 2026. | https://developers.cloudflare.com/workers/runtime-apis/web-crypto/ ; https://blog.cloudflare.com/workers-ml-kem-ml-dsa-support/ |
| Sizes | ML-DSA-44 (~128-bit, category 2): 1312-byte public key, 2420-byte signature. ML-DSA-65 (~192-bit, category 3): 1952-byte key, 3309-byte signature. Chrome's guide recommends ML-DSA-65 as the default, feature detection with `SubtleCrypto.supports()`, and a fallback to Ed25519, which *isn't* post-quantum. | https://developer.chrome.com/docs/modern-web-guidance/guides/security/digital-signatures |
| JS library | `@noble/post-quantum` (0.8.0 on npm today): `ml_dsa44/65/87` from `@noble/post-quantum/ml-dsa.js`. The README says it "has not been independently audited yet" (self-audited at 0.6.1). It "does not claim constant-time execution", and ML-DSA signing deviates from FIPS 204 §3.6.4's no-floating-point clause. ML-DSA-65 on an Apple M5: about 4.6k signs/s and 6.4k verifies/s. Measured here, `ml_dsa44` alone bundled with esbuild `--minify` is **27.8 KB minified, 10.1 KB gzipped**. It has three noble dependencies (hashes, curves, ciphers). | https://github.com/paulmillr/noble-post-quantum |

So ML-DSA would mean native code on Chrome and a roughly 10 KB unaudited JS fallback for Firefox and Safari Players, plus signatures of 2.4 KB or more on every Player message.

### Ed25519 and ECDSA (classical, not quantum-resistant)

- Ed25519 `sign` and `verify` in `crypto.subtle`: **Chrome 137, Firefox 129, Safari 17**. Safari's signatures are randomized, not RFC 8032-deterministic. ECDSA P-256 has been everywhere for years. Sources: https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/sign, https://developer.chrome.com/docs/modern-web-guidance/guides/security/digital-signatures, and browser-compat-data (above).
- Workers: Ed25519 is native with no flag (https://developers.cloudflare.com/workers/runtime-apis/web-crypto/).
- **Shor's algorithm breaks both**, so they fail map #113's standing decision that Player identity meets ADR 0003's quantum-resistance bar. They'd be useful only as one half of a hybrid with ML-DSA.

### HMAC-SHA-256 or AES-256-GCM under a per-Player key

- Both have long been baseline in every browser's `crypto.subtle` and in Workers, with no flag (https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/sign, https://developers.cloudflare.com/workers/runtime-apis/web-crypto/). AES-256-GCM is already in this codebase: `sealMessage` and `openMessage` in [`src/sharing/battleKey.ts:56-83`](https://github.com/partialinfinity/dnd-battle-tracker/blob/d915c66edc20b16efc169f2e8fa8f7bf57e9a8b3/src/sharing/battleKey.ts#L56-L83).
- **Quantum strength:** with a 256-bit key, Grover leaves about 128 bits for key search. That is the argument ADR 0003 makes for AES-256 and SHA-256 ("Why this is quantum-resistant without ML-KEM or ML-DSA"). A 128-bit GCM tag or 256-bit HMAC tag is a forgery bound, not a key search, so Grover doesn't halve it in any useful way.
- **What it proves:** only the Player and the Dungeon Master hold a given Player's key. Other link holders, and the relay, can't produce a message the Dungeon Master accepts as that Player's. The Dungeon Master *could* forge one, but the Dungeon Master is the authority anyway, so that costs nothing.
- **AES-GCM vs HMAC:** AES-256-GCM under the Player's key gives authentication *and* confidentiality in one primitive the code already uses. HMAC alone authenticates, so the payload would also need sealing under the Battle Key to stay hidden from the relay. Prefer AES-256-GCM with a fresh 96-bit IV, as `sealMessage` does. GCM isn't key-committing, but that only matters to an attacker who knows the candidate keys, and a Player knows only their own.
- **What it needs that ML-DSA doesn't:** the key is a *shared secret*, so getting it to the Dungeon Master must be confidential. Sending it sealed under the Battle Key, to the Dungeon Master only (see section 2), hides it from the relay and from other Players, because the relay never forwards Player frames to Players. A Battle Key holder who could also see relay traffic could read it. That is the same trust ADR 0003 already places in the relay.
- **Replay:** with either a MAC or a signature, the relay can replay a Player's old message. A per-Player monotonically increasing counter inside the authenticated payload, which the Dungeon Master checks, closes that. ADR 0003 left replay out of scope for Dungeon Master to Player traffic because it only shows stale state. For Player to Dungeon Master traffic, a replay *changes* the Battle, so it is in scope.

### Recommendation

Authenticate each Player with a **256-bit per-device Player key, sealing each Player message with AES-256-GCM** (plus a counter against replay). It meets ADR 0003's bar on every browser and in Workers today, adds no dependency, and reuses `battleKey.ts`'s primitives. Like ADR 0003, it makes "no ML-DSA is needed" a deliberate choice, not a gap. Revisit ML-DSA if a party other than the Dungeon Master ever has to verify a Player, or once Firefox and Safari ship it.

Open questions for the grilling and ADR tickets on #113:

- How the Player identity relates to the key. One option is to derive it from the key, for example a hash, so a known identity can't be re-enrolled under another key.
- Whether to keep the Player key non-extractable in IndexedDB on the Player's device.
- That Controllers' keys join the Dungeon Master's saved battle file, which then holds more secrets.

## 2. The relay today, and what upstream routing takes

All references are to [`worker/index.ts`](https://github.com/partialinfinity/dnd-battle-tracker/blob/d915c66edc20b16efc169f2e8fa8f7bf57e9a8b3/worker/index.ts) at `d915c66` unless they name another file.

**What a Player connection can do today:**

- Connect with only the relay subprotocol. Any connection without a valid `proof.` subprotocol is a Player (`beforeConnect`, L169-190: `role` defaults to `'player'` at L181). The Worker stamps the role in `x-battle-role` (L24, L187-188), and the Durable Object turns it into a connection tag (L44-48).
- Receive things. On connect, the relay asks the Dungeon Master for a snapshot, or tells the Player `dungeon-master-away` (L80-82). After that the Player gets every Dungeon Master frame (L114) and `dungeon-master-away` when the Dungeon Master leaves (L118-122).
- **Send nothing.** Any frame from a non-Dungeon Master connection closes it with 1008 "Players send nothing" (L86-89). This is tested at [`worker/relay.test.ts:246-250`](https://github.com/partialinfinity/dnd-battle-tracker/blob/d915c66edc20b16efc169f2e8fa8f7bf57e9a8b3/worker/relay.test.ts#L246-L250). The protocol says so in [`src/sharing/protocol.ts:49-54`](https://github.com/partialinfinity/dnd-battle-tracker/blob/d915c66edc20b16efc169f2e8fa8f7bf57e9a8b3/src/sharing/protocol.ts#L49-L54), and the Player client has no send path ([`src/sharing/playerClient.ts:1-4`](https://github.com/partialinfinity/dnd-battle-tracker/blob/d915c66edc20b16efc169f2e8fa8f7bf57e9a8b3/src/sharing/playerClient.ts#L1-L4)).
- Shared guards: Origin must match the host (L172), a per-IP-and-Battle connect rate limit (L174-178), and at most 50 sockets per Durable Object (L54-56, `LIMITS` in [`protocol.ts:66-70`](https://github.com/partialinfinity/dnd-battle-tracker/blob/d915c66edc20b16efc169f2e8fa8f7bf57e9a8b3/src/sharing/protocol.ts#L66-L70)). The size limit (L97-100), the binary-only rule (L91-95) and the per-second rate limit (L102-112) apply only to the Dungeon Master.
- **A connection's id is client-chosen.** PartyServer takes it from the `_pk` query parameter and falls back to `nanoid()` (`node_modules/partyserver/dist/index.js:600-601`, partyserver ^0.5.10). The relay can't use it as an identity: identity has to live inside the authenticated bytes.

**What Player to Dungeon Master routing takes (Dungeon Master only, never broadcast):**

1. **Relay `onMessage`:** replace the close at L86-89 with a Player branch:
   - Accept only binary frames, as L91-95 does for the Dungeon Master.
   - Apply a Player size cap, much smaller than 256 KB, since a Player sends one Creature's edit.
   - Apply a per-Player rate limit, keeping `{windowStart, messages}` in each Player's connection state the way L74 and L102-112 do for the Dungeon Master. It survives hibernation in the socket attachment.
   - Then `this.dungeonMaster()?.send(message)` (L131-136), and **never** loop over `getConnections('player')`. Keeping the broadcast at L114 inside the Dungeon Master branch only is the whole "never broadcast" guarantee.
   - With no Dungeon Master connected, drop the frame, or answer `dungeon-master-away` (L82). Map #113 already decided Controllers can't edit while the Dungeon Master is away.
2. **The relay needs no key and no crypto.** It can't verify a Player's MAC and shouldn't try: the Dungeon Master verifies. The relay stays storage-free (ADR 0001) and keeps forwarding opaque bytes (ADR 0003).
3. **Protocol** ([`protocol.ts`](https://github.com/partialinfinity/dnd-battle-tracker/blob/d915c66edc20b16efc169f2e8fa8f7bf57e9a8b3/src/sharing/protocol.ts)):
   - Add a `PlayerMessage` type, a Player size limit and a Player rate limit to `LIMITS`.
   - Reword the "Players send nothing" doc at L49-54.
   - Add a test replacing [`relay.test.ts:246-250`](https://github.com/partialinfinity/dnd-battle-tracker/blob/d915c66edc20b16efc169f2e8fa8f7bf57e9a8b3/worker/relay.test.ts#L246-L250) that asserts a Player frame reaches the Dungeon Master and no other Player.
4. **Dungeon Master client:** [`src/sharing/dungeonMasterClient.ts:157-158`](https://github.com/partialinfinity/dnd-battle-tracker/blob/d915c66edc20b16efc169f2e8fa8f7bf57e9a8b3/src/sharing/dungeonMasterClient.ts#L157-L158) runs `JSON.parse` on every inbound frame, on the assumption that it is relay JSON text. It needs `binaryType = 'arraybuffer'` and a branch for binary frames: look up the claimed Player identity, open the frame with that Player's key, check the counter, then apply the edit if that Player Controls the Creature.
5. **Player client:** [`playerClient.ts`](https://github.com/partialinfinity/dnd-battle-tracker/blob/d915c66edc20b16efc169f2e8fa8f7bf57e9a8b3/src/sharing/playerClient.ts) gains a send path. Its socket has `maxEnqueuedMessages: 0` (L70), so edits made while disconnected are dropped rather than queued. That fits "can't edit while the Dungeon Master is away", but the UI must say so.
6. **ADRs:** this supersedes "only the Dungeon Master publishes" (ADR 0001, and ADR 0003's "Players send nothing" consequence). The new ADR map #113 plans should record Player to Dungeon Master frames as binary-only and sealed, and routed to the Dungeon Master only.
