# SpaceForce MOO1 menus audit and Impossible strategy check

Audit date: 28 Dec 2026. Baseline: `main` at `5041cec`. Viewports: 1280×800 and 844×390.

## Part 1 — 1-to-1 menu checklist

| Screen | Status | Notes |
| --- | --- | --- |
| Title / New Game | Pass | Galaxy sizes, five difficulties, opponents scaled by galaxy size (Huge 1–9), 10 races, banner colors, Continue/Load/New Game. |
| Control / colony panel | Fixed | Five sliders, locks, build selector, TRANS, RELOC already wired. Added Factories/Max, Shield, RESERVE pump. Slider values no longer clip. |
| Fleet deployment | Fixed | Counts, range, ETA, Accept already worked. In-transit fleets can now be selected, recalled, or redirected. |
| Bottom bar | Pass | Game, Design, Fleet, Map, Planets, Races, Tech, Next Turn. |
| Game menu | Fixed | Save/Load, Music/SFX, Fullscreen, F1 already worked. Added Continue and Quit to Title. |
| Ship Design | Pass | 6 slots, Scrap blocked on last design, core systems, 4 weapons, 3 specials, cost/space, Clear/Cancel/Build, 3D preview. |
| Fleet screen | Fixed | Added empire totals by design, destination names, Specs/Design jump. |
| Map screen | Fixed | Added fleets mode, habitable/unexplored filters, fuel/scanner readout. Control map draws fuel and scanner rings. |
| Planets screen | Fixed | Added Bases, Waste, current build, Empire Reserve Tax slider. |
| Races / spies / Audience | Fixed | Report, Hide/Espionage/Sabotage, Internal Security already wired. Added relative power bars, tech pickers, Demand Tribute. |
| Tech screen | Fixed | Six fields, locks, Equal, projects already wired. Added unlocked-tech lists. |
| Tactical combat | Fixed | 10×8 grid, Move/Fire/Wait/Retreat/Auto/Auto-Resolve already wired. Added Specials for cloak/repulsor/stasis/black-hole gear. Missile bases and planetary shields participate. |
| Bombard / invasion | Pass | Bombard prompt, TRANS invasion, ground modifiers, tech salvage. |
| Council / GNN / Aethelgard | Pass | 25-turn council, 2/3 majority, Defy → Final War, GNN, Guardian spoils, victory screens. |

Esc closes unlocked overlays. Combat, bombard, colonize, council, and victory stay locked until resolved.

## Part 2 — Impossible strategies

Verified in `src/sim/__tests__/impossibleStrategies.test.ts`:

1. Impossible AI uses the 1.5 production bonus, expands, researches, and designs warships, without soft-locking the campaign.
2. A Reserve Fuel Tank scout contests an unescorted AI colony ship. ECO-locked / ship-rush expansion founds a second colony.
3. Locked ECO at clean holds waste down; max IND grows factories; tax fills the treasury; Reserve pump raises colony production up to 2×.
4. Focused research produces breakthroughs; spy spend/mission/security commands apply; Audience tech swap resolves.
5. Miniaturization and hull space growth work; missile bases and planetary shields enter colony defense; missile boats can fight or auto-resolve.
6. Bombardment plus TRANS invasion can capture a colony and roll salvage.
7. Council vote, Defy → Final War, Guardian spoils, and conquest victory all resolve on Impossible.

## Mechanics fixed in this pass

- RESERVE UI and 2× production pump
- RELOC now sends newly built ships to the rally colony
- Scout/fleet contest blocks colonization
- Empire tax skims production; half the skim reaches the treasury
- Planetary shields build from leftover DEF once the tech is known
- Fleet recall and redirect
- Audience Demand Tribute and selectable tech swaps
- Combat Specials
- Colony ECO lock is honored (auto-clean no longer overrides a lock)

## Verification

- `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`
- Headless Chrome walkthrough: `scripts/verify-menus-audit.mjs` at 1280×800 and 844×390
