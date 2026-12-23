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

**Start with 0A and 0B — real-device phone playtest blockers found on Dec 23, 2026.**

0A. **P0 Phone Playtest Bugs, Tactical Combat Exit Soft-Lock & Mobile WebGL Crashes**
   - **Phone UI clipping & unscrollable submenus:** Buttons get clipped off-screen on real phones so they cannot be seen or tapped; submenus lack scrolling or overflow the viewport instead of sizing cleanly to fit without needing scroll (fix layout sizing first so no scroll is needed where possible, and add clean `overflow-y: auto` + safe-area padding anywhere content can exceed viewport height).
   - **Stuck in Tactical Battle Screen:** After a tactical battle concludes, the game gets stuck in the tactical battle screen and fails to return to the main galaxy map screen. Audit every combat end-state (victory, defeat, retreat, planet bombardment/invasion handoff, orbital defense resolution, auto-resolve) to guarantee clean state transition back to the galaxy map and disposal of the tactical scene.
   - **Mobile crashing, black screens, and freezes:** Likely mobile WebGL memory/context exhaustion (not just weak cell signal, since gameplay runs locally after load). Audit Three.js lifecycle on mobile: cap `renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))`, explicitly dispose Three.js geometries/materials/textures/renderers when unmounting tactical combat or cinemas, lazy-load `.glb` models per battle rather than holding all models in GPU memory at once, add `webglcontextlost`/`webglcontextrestored` recovery, and tone down heavy post-processing/bloom on mobile viewports.
   - **Planetary Build Menu bugs:** (a) Players cannot cancel an active build or swap to a different build in the planetary build menu. (b) The **Ships slider** is erroneously controlling **building construction time** instead of only ship construction—audit colony production allocation (`src/sim/` + colony UI) so building construction and ship construction are cleanly separated and intuitive.

0B. **MOO1 + MOO2 Core Gameplay Feel & Familiarity Overhaul**
   - The MVP has strong visuals and subsystems, but does not yet *play* smoothly end-to-end like *Master of Orion 1* (1993) + *Master of Orion 2* (1996).
   - Needs a thorough human-style playtest pass across the entire turn loop (galaxy map navigation → colony economy/build queue/sliders → fleet dispatch & ETA → tactical battle → bombardment/invasion → clean return to galaxy map → tech/diplomacy/End Turn) so every screen flows naturally and feels immediately familiar to MOO1/MOO2 players.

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

## Ready-to-paste AI prompts

Paste one prompt into Cursor. Stay inside that track.

### Prompt 0A — P0 Playtest Bugfix & Mobile Stability

```
You are editing KA9KREW/SPACEFORCE. Follow .cursorrules, ARCHITECTURE.md, and GAME_DESIGN_NOTES.md.

Goal: fix the Dec 23, 2026 real-device phone playtest blockers. Do NOT add new factions, hulls, cinema systems, or PvP features.

Context: Compact layout is `@media (max-width: 960px), (max-height: 520px)` in src/styles.css. Target 844×390 landscape. Tactical combat is 22×14. src/App.tsx keeps the tactical canvas mounted while `game.combat` exists and `game.combat.winnerEmpireId` is set, even after `phase` returns to galaxy. dismissCombat / closeCombat must clear combat and dispose the Three.js scene. Renderer pixel ratio is currently capped at 2 in src/render/postfx.ts. GLB models are cached in src/render/assets.ts. Colony sliders live in src/sim/colony.ts; colonyBuildRate currently uses ship+def for the whole queue. ColonyPanel and ColonySurfaceModal dispatch queueBuilding / cancelQueue / setSlider. ColonySurfaceModal shows the current queue item with rush, but no cancel.

Do:
- Phone UI: fix layout sizing first so HUD buttons and submenu actions fit on real phones without clipping. Where content can still exceed viewport height, add clean `overflow-y: auto` and safe-area padding. Keep galaxy stars readable.
- Tactical exit: audit every combat end-state (victory, defeat, retreat, planet bombardment/invasion handoff, orbital defense resolution, auto-resolve). Guarantee a clean transition back to the galaxy map (or the intended assault cinema) and disposal of the tactical scene. The Return to Galaxy / Planetary Assault control must stay tappable on 844×390.
- Mobile WebGL: cap `renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))`, dispose geometries/materials/textures/renderers when unmounting tactical combat or cinemas, lazy-load `.glb` models per battle instead of holding every mesh in GPU memory, add `webglcontextlost` / `webglcontextrestored` recovery, and tone down bloom/post-processing on mobile viewports. Missing GLB still falls back to procedural meshes. Prefix public assets with import.meta.env.BASE_URL.
- Planetary build menu: players must be able to cancel an active build and swap to a different build. Separate building construction from ship construction so the Ships slider controls only ship production. Keep five sliders totaling 100%, 22×14 combat, and JSON-serializable GameState. New player actions stay Command union members handled by applyCommand.

Verify: npm run typecheck && npm run lint && npm run build. Play a tactical fight through victory, defeat, retreat, auto-resolve, and planetary assault handoff on desktop and 844×390 landscape, then confirm return to the galaxy map. Confirm colony queue cancel/swap and that the Ships slider does not change building construction time.
Open a PR that lists the phone clipping fixes, combat end-states tested, mobile WebGL lifecycle changes, and colony build-menu fixes.
```

### Prompt 0B — MOO1+MOO2 Core Gameplay Loop & Feel Overhaul

```
You are editing KA9KREW/SPACEFORCE. Follow .cursorrules, ARCHITECTURE.md, and GAME_DESIGN_NOTES.md.

Goal: make the existing campaign play smoothly end-to-end like Master of Orion 1 (1993) + Master of Orion 2 (1996). Do NOT rebuild shipped systems, add new factions/hulls, or change 22×14 combat.

Context: The MVP already has galaxy/colonization, colony sliders and queues, fleets, 22×14 tactical combat, bombardment/invasion, tech, diplomacy, Turn Summary, and End Turn. Track 0A covers P0 phone crashes, combat soft-locks, and build-menu bugs; this track is the human-style playability pass after those blockers. Catalogs live in src/data/*. Turn loop is src/sim/turn.ts. Colony production is src/sim/colony.ts. Combat is src/sim/combat.ts. UI dispatches Command objects from src/App.tsx and src/ui/*.

Do:
- Play the full turn loop as a MOO1/MOO2 player would: galaxy map navigation → colony economy/build queue/sliders → fleet dispatch & ETA → tactical battle → bombardment/invasion → clean return to galaxy map → tech/diplomacy/End Turn.
- Fix friction that makes a screen feel unfamiliar or stuck: unclear next action, missing ETA, sliders that do not match MOO2 allocation, queue/build flow, combat-to-galaxy handoff, and End Turn pacing.
- Keep MOO1-clean star readability and MOO2 turn flow (sliders, queues, Turn Summary, colony surface, End Turn). Keep 844×390 landscape HUD intact.
- Change rules in src/sim/*, catalogs in src/data/*, presentation in src/ui/*. No sim math in React beyond presentation. Keep GameState JSON-serializable.

Verify: npm run typecheck && npm run lint && npm run build. Spot-check a new game through at least one full turn loop on desktop and 844×390 landscape: colonize or manage a colony, queue a build, dispatch a fleet, fight or auto-resolve, return to the galaxy map, then End Turn.
Open a PR that lists each turn-loop screen played and the familiarity fixes made.
```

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
