# Cursor / AI handoff — Nick’s brother

You can clone this repo, point Cursor / Claude / another coding assistant at it, and ship focused PRs without breaking conventions.

Snapshot: `KA9KREW/SPACEFORCE` `main` @ `d4c599d22cdd1a597979f7fea5066cfc94a25892`.

Read first: `.cursorrules`, `ARCHITECTURE.md`, `GAME_DESIGN_NOTES.md`, `.cursor/rules/project.mdc`.

## Quickstart

```bash
git clone https://github.com/KA9KREW/SPACEFORCE.git
cd SPACEFORCE
npm install
npm run dev
```

Open `http://127.0.0.1:5173/`. Production: https://ka9krew.github.io/SPACEFORCE/

### Test cutscenes

Local:

- Bombard: `http://127.0.0.1:5173/?cinema=bombard` (aliases `assault`, `1`)
- Invade: `http://127.0.0.1:5173/?cinema=invade` (alias `invasion`)
- Stellar Converter: `http://127.0.0.1:5173/?cinema=stellar`

Pages: prefix `/SPACEFORCE/` before the query, e.g. `https://ka9krew.github.io/SPACEFORCE/?cinema=stellar`.

In a running campaign, bombard/invade from orbit after winning a fight. Stellar Converter needs a Titan or Doom Star with that weapon. Tech/spy/salvage cinemas fire from play; SPACE/ESC skips.

### Test mobile landscape

1. Chrome DevTools → device toolbar → **844 × 390**, landscape, touch.
2. Start or continue a game. Confirm status strip + command bar stay on-screen, galaxy is tappable, system drawer does not cover the whole map, combat HUD stays unclipped.
3. Rotate banner appears in narrow portrait (`src/ui/RotateBanner.tsx`). Touch devices request fullscreen + landscape lock (`src/ui/fullscreen.ts`).
4. Optional Puppeteer scripts (need a preview server + Chrome): `scripts/verify-phone-hud.mjs`, `scripts/verify-pass6.mjs`, `scripts/verify-portraits.mjs`, `scripts/verify-ship-designer.mjs`. They are **not** npm scripts; `package.json` only wires `verify:pass5`.

### Before every PR

```bash
npm run typecheck
npm run lint
npm run build
```

Worker changes: `npm run typecheck:worker`. Optional: `npm run verify:pass5`.

## Open backlog (prioritized, non-overlapping)

These tracks are **not** done. Everything in `GAME_DESIGN_NOTES.md` is already on `main` — do not rebuild it.

1. **Live 1v1 PvP + caster/spectator tournament hardening**  
   Scaffolding exists: Blitz rules, Draft/Ban, Glicko-2, Worker Durable Objects, WebSocket rooms with `spectator` role, Replay Caster fog views. Gaps: Worker may be undeployed (`VITE_PVP_API_URL` unset on Pages), no NAT/TURN layer (transport is WebSocket, not WebRTC), spectator/tournament flow is not stress-tested, reconnect/timer/desync cases need real matches.

2. **Gameplay / AI / tech-tree balance and pacing from real playtesting**  
   Campaign, AI (`src/sim/ai.ts`), 47 techs, monsters, and Rift Crisis all run. Needs human games: opening tempo, slider defaults, tech costs, monster spawn timing, crisis turn 14, council timing, Blitz turn caps.

3. **Combat / UI SFX and audio polish**  
   Procedural SFX + sequenced music exist. Gaps: richer per-weapon / UI / cinema cues, mix balance, mobile unlock/resume, still no sample library.

4. **Campaign diplomacy and espionage depth**  
   Trade/NAP/war/peace, council vote, three spy missions, and spy cutscenes exist. Gaps: treaties beyond four actions, AI diplomacy personality, longer spy campaign, counter-intel texture.

5. **Steam / Electron / Capacitor packaging**  
   Web + PWA install prompt only. No desktop/mobile native shells, store builds, or offline service worker.

Pick **one** track per PR.

## Five ready-to-paste AI prompts

Paste one prompt into Cursor. Stay inside that track.

### Prompt 1 — Live PvP / spectator tournament hardening

```
You are editing KA9KREW/SPACEFORCE. Follow .cursorrules, ARCHITECTURE.md, and GAME_DESIGN_NOTES.md.

Goal: harden live 1v1 Blitz for tournaments and casters. Do NOT rebuild campaign, combat, or cinemas.

Context: Live PvP is optional Cloudflare Worker WebSockets (worker/, src/net/), not WebRTC. Spectator role already exists on /ws/room/:code. ReplayCaster already has P1/P2/Omniscient fog. Pages works offline when VITE_PVP_API_URL is unset.

Do:
- Read CLOUDFLARE_DEPLOY.md, worker/src/matchRoom.ts, matchmaker.ts, src/net/socket.ts, src/ui/PvpHub.tsx, src/ui/ReplayCaster.tsx, src/sim/blitz.ts.
- Fix real bugs in queue, private rooms, timers, reconnect, draft lock, and spectator attach. Keep GameState serializable and commands authoritative on the Worker.
- Add a caster/spectator path that can watch a live room without taking a player seat.
- If you add TURN/WebRTC, treat it as optional ICE for a new transport; do not rip out the working WebSocket rooms.
- Keep 844×390 landscape HUD intact. Prefix public assets with import.meta.env.BASE_URL.

Verify: npm run typecheck && npm run lint && npm run build && npm run typecheck:worker && npm run verify:pass5.
Open a PR that lists match scenarios tested (hotseat, private code, spectator, caster replay).
```

### Prompt 2 — Balance and pacing pass

```
You are editing KA9KREW/SPACEFORCE. Follow .cursorrules, ARCHITECTURE.md, and GAME_DESIGN_NOTES.md.

Goal: one focused balance/pacing PR from playtest findings. Do NOT add new factions, hulls, or cinema systems.

Context: Catalogs live in src/data/*. AI is src/sim/ai.ts. Turn loop is src/sim/turn.ts. Tech tree is 47 techs in src/data/techs.ts. Crisis starts at turn 14. Events wait until turn > 10 then 12–18 turn cooldown.

Do:
- Change numbers only in src/data/* (and AI weights in src/sim/ai.ts if needed). No hardcoded balance in React.
- Keep 22×14 combat, five sliders totaling 100%, and JSON-serializable GameState.
- Preserve MOO2 pacing: Turn Summary, colony surface, End Turn.
- Document before/after values in the PR body.

Verify: npm run typecheck && npm run lint && npm run build. Spot-check a new game on desktop and 844×390 landscape.
```

### Prompt 3 — Combat / UI SFX and audio polish

```
You are editing KA9KREW/SPACEFORCE. Follow .cursorrules, ARCHITECTURE.md, and GAME_DESIGN_NOTES.md.

Goal: richer combat and UI audio. Do NOT change sim rules or add a looping drone/hum.

Context: src/audio/sfx.ts owns procedural SFX. src/audio/music.ts owns sequenced D-Dorian galaxy phrases and combat pulse. Separate mute toggles exist on the HUD.

Do:
- Extend SfxName and playSfx call sites for weapons, shields, UI confirms, cinema beats, and turn flow.
- Keep music sequenced and melodic. Crossfade galaxy vs combat; never add a constant oscillator bed.
- Unlock/resume AudioContext on first gesture; keep mobile autoplay-safe.
- Audio modules must not import sim rules.

Verify: npm run typecheck && npm run lint && npm run build. Play galaxy, combat, bombard cinema, and 844×390 with sound on/off.
```

### Prompt 4 — Diplomacy and espionage depth

```
You are editing KA9KREW/SPACEFORCE. Follow .cursorrules, ARCHITECTURE.md, and GAME_DESIGN_NOTES.md.

Goal: deepen campaign diplomacy and spies without rewriting combat or PvP.

Context: src/sim/diplomacy.ts has trade/nap/war/peace and a majority council vote. src/sim/espionage.ts has stealTech, sabotage, frameRival. Cutscenes already cover spy_theft, spy_breach, invasion_salvage. Leaders and GNN already exist.

Do:
- Add rules in src/sim/*, catalogs in src/data/*, UI in src/ui/DiplomacyModal.tsx and EspionageModal.tsx.
- New player actions must be Command union members handled by applyCommand.
- Keep AI from cheating fog. Keep 844×390 modal layout usable.
- Do not duplicate existing treaty buttons or spy missions; extend them.

Verify: npm run typecheck && npm run lint && npm run build. Play first contact, a treaty, a spy mission, and a council vote.
```

### Prompt 5 — Steam / Electron / Capacitor packaging

```
You are editing KA9KREW/SPACEFORCE. Follow .cursorrules, ARCHITECTURE.md, and GAME_DESIGN_NOTES.md.

Goal: package the existing Vite web build for desktop and/or mobile stores. Do NOT rewrite the game.

Context: npm run build emits dist/. GitHub Pages uses base /SPACEFORCE/. Local/dev and native shells should keep base /. PWA manifest is public/manifest.webmanifest (fullscreen landscape). There is no service worker today.

Do:
- Add a thin Electron and/or Capacitor shell that loads the Vite build, keeps landscape fullscreen, and preserves localStorage saves (spaceforce-save-v1).
- Asset paths must still work: either base / or the same BASE_URL helper already used in src/ui/publicUrl.ts.
- Do not break GitHub Pages deploy (.github/workflows/deploy-pages.yml).
- Document install/run commands in README. Keep phone 844×390 landscape as a first-class target.

Verify: npm run typecheck && npm run lint && npm run build, then launch the packaged shell and confirm New Game, save/load, and one cinema demo query.
```

## Conventions cheat-sheet

- Commands in, `GameState` out. No sim math in React beyond presentation.
- Catalogs in `src/data/`. GLB/WebP paths in `src/data/assets.json`.
- `import.meta.env.BASE_URL` on every `public/` URL.
- Three.js `0.187.x`, AgX, half-float bloom.
- Missing GLB → procedural mesh. Planets → 1024×512 WebP maps, not sphere models.
