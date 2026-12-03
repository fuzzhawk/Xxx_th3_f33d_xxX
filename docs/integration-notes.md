# Integration notes (lead)

Running list of wiring the lead must do before the final push.

## Done
- Hints: merge, tetris, starfox, dice, platformer (games/all.js).
- Video year in the card header (`p.date`), "Classic erotica" kicker in reads.js, tap-to-zoom for classic comic pages (`.zoomview` in style.css).
- Builder CI: video upload dates now come from the watch page's meta tags even behind YouTube's bot check (run 4: 46/46 dated, all 5–20 years old); short-form search ages ("15y ago") parsed; erotica works pinned to known Gutenberg ids.
- Builder CI run 6 (memes/power/products): 5 strips + 21 remixes in a quick build, power facts present, 24 background groups / 570 images; memes fall back to any topic for related facts (quick builds crashed). Product `imgs` are now indexes into sprites.json (`propSrc(i)` in assets.js) instead of copied data URIs.
- Package backgrounds → Skin (`skin.bgSet`, 50% of games), loading animation, wiki topic colours.

## Notes from finished packages
- Characters: persona.js shared spec; MARROW VER m5, Crystal VER c2 (caches refresh); brawler roster from the persona pool; saved hero fights every other match; hero = { name, seed, persona, dnd, crystal, marrow } (old saves upgrade).
- Merge + Tetris: done; stacker.js deleted.
- Creatures: spirits.js done; monster() returns it (square frames facing right; walk/attack/hurt/dead/big/anatomy lazy); beasts.js deleted (lead).
- Images: background groups + sprite tags; CI fixes done (Commons vetting loosened + diagnostics, Met v1.1, AIC chunked) — needs CI re-run together with the builder fixes.
- Sky Fox: done (three.js SNES polygons, 7 environments, 3 bosses); hint set.
- Grave Merge: done (spirit chains, graveyard scene, merge/evolve moments); `trails` mutator excluded.
- Feed content: psych 8 physics generators, products with 2–4 matched PNGs (`imgs`), power scale facts + `why` lines; no CSS.
- Road Racer: done (instant steering, never stuck, explosions/chain blasts, 6 biomes × 5 stages, checkpoints); billboards/signs no longer mirrored (lead); hint updated.
- Haruspicy: done (burst sacrifice, physics gore, spirit ichor, landing-position readings); liver house names drawn along the spokes (lead).
- Downhill: done (late-press backflip only, landing tolerance, smooth hill, gap wall fix, parallax/time-of-day); hint updated.
- Hell Maze: done (three.js Build-style sectors, slopes, room-over-room bridge halls, 7 weird weapons, gibs/decals/pools, spirit monsters + boss); doom.js deleted; hint updated.
- Crystal Quest: done (seeded 5-chapter story with twists, shops/gear, 3-phase bosses with telegraphed attacks, 6-class recruits, Book II).
- Crystal sheets: PNG for the IndexedDB cache is now encoded in the worker (OffscreenCanvas.convertToBlob); main-thread toBlob only as an idle-time fallback (lead).
- Expeditions: done (9 places × 8 mission types, goal panel + arrow, Crystal friends, spirit foes); mystery.js deleted; hint set. Old game keys in older packages (mystery, stacker, necro, golf) are upgraded on load (`upgradeGamePost` in all.js, called from feed.load).
- Action four: done (Slingshot horizontal rework on new rigid.js; Rocks gentle waves + psychedelic backdrop; Robo Arena sparse start + ramp; Cave Horde weaker rock + calm autopilot); physics.js deleted; sling hint updated.
- Outland: done (12 biomes incl. the 8 new ones, rolling terrain, water/ice/lava, time of day, fog/mist/weather, spaced scenery, theme pictures painted into 8 texture tiles + bgSet sky panorama, about a quarter of the enemies); fixed `best` shadowing crash and single-shot autopilot.
- Monster Battle: done (overworld region per post with tall grass, village shrine, trainers; 8-element type chart, 55 moves, status/weather, SP 必殺 BURST; catch orbs, dex, team of 6, evolution; anime FX); hint updated.
- Memes: 8 new formats (venn, nobody, placard, wanted, align, flow, graph, triptych), subject-coherent remixes, conversation strips ("A and B on <subject>"); strip volume online depends on Wikiquote subject matches.

## To do
- Service worker cache bumped to feed-shell-v4 (lead).
- Link any further `www/css/<package>.css` files (only oracle-rhymes.css so far: linked + in sw.js SHELL).
- Final (done 2026-11-07): harness pass over all 38 game types with no errors; app smoke test clean; offline full build 4,205 posts with every game key registered; merged into claude/repo-access-mobile-a25dht in one push with packages/request.json → 2026-W45.

## Morning & evening modes (2026-11-08)
- `www/js/modes.js`: morning / day / evening. The clock picks one when the app opens and after 45+ minutes away (evening 23:00–05:00, morning 05:00–11:00, day otherwise; Settings → Morning & evening turns this off). Top-bar switch and picker; evening adds a blue-light filter (`#bluelight`, amber multiply) with a slider in the top bar.
- `www/css/modes.css`: light pastel morning theme, earth-tone evening theme, mind cards.
- `www/js/mindful.js`: cards made on the phone — morning: greeting, body + breathing pacer (glowing body part, in 4 · hold 2 · out 6), short prompts; evening: greeting, dream guides (text), dream scenes, imagined worlds with a painted postcard. Also the quote card.
- `www/js/feed.js`: mode feeds show only mode content: package posts from `morning.json` / `evening.json` (wiki, video, quote, poem) mixed with mind cards and the garden (third card, then every 5+). The day feed gets a garden card every ~22 posts (`settings.gardenInFeed`).
- `www/js/games/garden.js` (type `garden`): one shared garden in IndexedDB (`garden-v1`), real-time growth and catch-up between visits, planting / watering / seed gathering / harvest, animals that move in and breed when fed in pairs, clearing tall grass to expand, ponds and 11 ruins with rare seeds. Light follows the card's mode; day has gusts, showers and rainbows. Autopilot only tends.
- Builder: `tools/modes.mjs` + `topics.json → modes` (morning: human biology, neuroplasticity, nootropics, breathwork articles; miraculous life, wildlife, vistas, kindness videos; uplifting quotes. Evening: mysticism, dreams, sci-fi worlds articles; introspective quotes; night poems from PoetryDB). CI builder test run 7 passed (`--quick --only morning,evening`).

## Garden world + sage mornings (2026-11-08, later)
- Morning theme is a dimmed, desaturated sage green (`www/css/modes.css`, theme-color `#bfcbbb`; first `#dce5d8`, darkened on request). The body card canvas and the garden's morning light are dimmed to match.
- The garden is now a world (`www/js/games/garden-world.js` + `garden.js`), saved as `garden-v2` (a `garden-v1` save moves into the middle of the new meadows, ruins/plants/animals/inventory kept):
  - The meadows (128×128): meadow, forests (pine/oak/birch, ferns), flower fields, lakes with a small island (tap water beside the shore to build plank bridges), rocky hills with 3–4 cave mouths, 12 ruins including the Cloud Stair.
  - The caverns (64×64, cellular caves): lantern-lit darkness, rubble to clear, pools, glowshrooms (cave-only seeds), crystals, 3 ruins, bats/glowworms/salamanders/cave fish; ladders back up to each mouth.
  - The sky islands (64×64): islands over a cloud sea joined by cloud paths, mist to clear, cloud steps (tap the cloud sea beside an island), 3 ruins, sky orchids, cloud sheep/swallows/dragonflies; reached by the Cloud Stair once uncovered.
  - Map chunks are painted on demand (16×16 tiles, LRU of 54) and a minimap shows explored tiles; draw cost ~0.5 ms/frame in the test browser, save ≈200 KB.

## Garden: lo-fi pixels and live terrain (2026-11-08, later still)
- Bug fix: after planting (or watering, feeding, clearing) the hero stayed in the cast pose. Crystal's `cast()` loops until `stopCast()`, so `garden.js` now stops the cast when the task timer runs out and whenever a new walk starts.
- The world is drawn into a 240×280 buffer at one pixel per world pixel and scaled up without smoothing, with film grain and a soft vignette; the UI stays sharp on top.
- Live terrain, stepped at 60 Hz inside `step()`:
  - Grass is no longer baked into the chunks. `bladesFor()` gives each tile its blades: tall wild grass, or small clumps on meadow/forest/flower tiles. Each tile is a spring pushed by a travelling wind wave and by anyone walking past (hero and animals).
  - Plants sway on springs too; trees shake and drop leaves when brushed. Leaves and petals fall, rest, fade and get kicked up again.
  - Water is a 2-px height field over the view (`Ripples`): rain, wind, swimming animals and new bridges send rings across lakes and cave pools.
  - Footprints show on sand and paths.
- Sprites (plants, animals, ruins, crystals) are alpha-thresholded and get a selective 1-px outline: a deep shade of the colour they border.
- Cost in the test browser: about 1.3 ms per draw plus 0.3 ms of physics per frame.

## Garden: dreamier, wordless controls, daily wild flora (2026-11-08, evening)
- Actions never hold the hero still. Crystal's animator gained `cancel()`, and `Actor.cancel()` wraps it. The garden cancels any pose the moment the hero walks, and every new walk drops the current action (its effect still lands). Emotes are shorter.
- No UI on the card at all: no minimap, seed, food or compass buttons. `seedFor()` picks the seed for a tile: reeds by water, ferns and trees in forest, sky orchids in the sky, never the same kind twice in a row. With no fitting seed the hero shakes their head. Every 45 s a wisp of light drifts toward the nearest hidden ruin. The first-visit tap ripples stay.
- `drawAtmos()` runs after the lighting. It applies a darker, cooler grade (multiply plus a little desaturation), then two banks of tileable, posterised, Bayer-dithered pixel mist that drift at different depths and slowly breathe, then a highlight-only bloom (a quarter-size copy squared and screened back). The values per light are in `ATMOS`.
- Daily wild flora: `tools/fetch-plants.mjs` (config `tools/data/plants.json`) downloads Kenney CC0 packs in CI via `.github/workflows/plants.yml`. It keeps plant sprites (by name, or by colour for numbered tile packs), trims them and shrinks them to garden sizes, then writes `www/assets/plants/` with `index.json` (kinds: tree, bush, flower, grass, crop, mushroom, cactus). `Wd.floraToday()` picks a dated handful (about 2–3 per kind) and `Wd.floraAt()` scatters them by a per-day tile hash over open meadow, forest and cave floor. They sway with the grass springs and don't block walking. The local test is `node tools/fetch-plants.mjs --local <dir>`; `tools/png.mjs` gained RGBA decoding and a PNG encoder.
- Morning mode is one step darker again (`--bg #a3af9f`), with deeper text and topic labels.
- Videos (`cards.js` `video()`): the YouTube embed uses `controls=0`, no annotations, no keyboard and no fullscreen. It always starts muted so autoplay is allowed, and unmutes once playing when your sound setting asks for it (always allowed in the app; on the web only after you've interacted with the page). The thumbnail stays over the player until it reports playing, plus about a second for YouTube's title flash. If it never starts, the thumbnail stays with a small corner triangle. The player itself never gets taps: one tap toggles sound (or starts a refused video), two taps like. `MainActivity` turns off the WebView's "media needs a user gesture" rule.
- Plants fetcher, round 2: kenney.nl gave no zip link to CI on the first run, so the fetcher now also finds escaped, relative and `/download` links, logs the page title and candidate links when it fails, then falls back to OpenGameArt (CC0 entries only). It also splits sheets into single plants, and each sprite's source is in `index.json` (`src`).

## Garden: real taps, trails, fog that parts, photo ground, layered caves, other gardeners (2026-11-08, night)
- **The movement bug:** once you were playing, the card sends `down`/`up` (not `tap`), and the garden only had `tap()`, so only the first tap of a session did anything. The garden now has `down`/`move`/`up`: a short press is a tap, and a drag steers the hero toward your finger, sliding along obstacles.
- **Trails:** tall grass, rubble and mist no longer block walking (`walkable()`; paths go straight through). Each footstep flattens two levels (`underfoot()`/`trample()`), so one walk through leaves a clear trail. Grass walked over nine times wears into a dirt path (`Rm.wear`, not saved; the path is).
- **Weather:** the wind is gentler and changes slowly. The full-screen mist layers are gone. Fog now comes in world-anchored patches (`stepFog`/`drawFog`): clusters of dithered puffs on springs that drift a few px/s downwind and part around the hero, animals and gardeners. They're denser over water and in forest, and are clouds in the sky. The amounts per light are in `ATMOS`.
- **Kenney flora removed:** the procedural plants are the garden's own again (`www/assets/plants`, the plants workflow and its fetcher are deleted).
- **Plant opacity:** Settings → Morning & evening → "Garden plant opacity" (80–95%, `settings.gardenPlantAlpha`). Flowers, shrubs and grass draw at that alpha ±3% per plant; trees stay solid.
- **Layered cave automaton** (`caField`): the classic cave automaton run at three scales and sampled as smooth fields.
  - `soilOf(Rm)` gives every tile 3 bits: dry/lush drifts, mossy hollows, and clover/pebble/crystal-sand clumps. It's derived from the seed and never saved; the painter tints and decorates by it in every realm.
  - Caves are now the blend of the three fields, cut at 46% floor, with separate halls joined by wandering tunnels. A garden whose cave hasn't been entered yet gets the new cave on load (`regenCave`, `G.caveGen = 2`).
- **Photo ground textures:** `tools/fetch-textures.mjs` (config `tools/data/textures.json`, workflow `.github/workflows/textures.yml`) pulls CC0 textures from Poly Haven, with ambientCG as the fallback. Each becomes a seamless 64 px greyscale detail tile centred on mid-grey in `www/assets/textures/` (`index.json` lists sets and credits). `texture()` lays them over the painted ground with `overlay`, so palette and light still decide the colour. With no textures, the ground is simply painted. `tone()`/`mixHex()` now return hex and accept rgb(), so tints chain (chaining was silently producing invalid colours).
- **Other gardeners** (`spawnNPCs`/`stepNPC`/`npcThink`/`npcAct`): three in the meadows, one in the caves (with a lamp) and one in the sky. They wander (sometimes through tall grass, making trails), sow (at most 24 a day, `G.npcSown`; plants marked `by: 'npc'`), water young plants, pet animals and wave when you pass. They respawn with each visit; their plants stay.

## Vitriol, Cave Crawler, Seed & Sage walking, a fifty-times world (2026-11-09)
- **Whole games in the feed** (`cards.js` `EXT_GAMES`/`extGame`, `feed.js`): Vitriol (vendored from fuzzhawk/-vitriol, branch `claude/procedural-shooter-game-hp5wkx`, GPL-3.0, in `www/ext/vitriol`) and Cave Crawler (`www/ext/cave-crawler.html`, from your upload). They alternate in the day feed every ~17 posts. Each runs in an iframe loaded on activate and dropped on deactivate.
  - `www/ext/vitriol/embed.js` (only with `?embed`) starts STORY on autopilot and adds a portrait camera that follows the operative and zooms with the action. Vitriol is watch-only: no touch controls.
  - Cave Crawler's appended embed script picks a delver, plays itself (digs, loots, plays cards with targets, answers chests and waystones) and zooms on the delver. A tap on the card hands it over.
- **Seed & Sage movement** (from fuzzhawk/weird_game `js/surface.js`), and nothing else from it:
  - A floating stick: drag anywhere, speed scales with the pull, and the anchor trails your finger past a 40-unit radius. `HERO_SPEED` 112.
  - The hero moves in sub-steps with a four-corner footing check (`standable`/`moveHero`).
  - Taps act only within reach (`reach()`). Portals are taken by walking onto them (`portalUnderfoot`).
- **World v3** (`garden-world.js`): realms surface 900², canyon 384², mountain 384², cave 192², deep 256², sky 192², canopy 192² (`SIZE`/`KIND`).
  - Behaviour follows `Rm.kind` (surface / cave / sky); palettes follow the name, with the new levels derived by `shiftPal`.
  - Nine surface biomes from coarse noise (`biomeAt`, `BIOME_TINT`) shape the ground and what grows.
  - Wild plants and animals are made per 16×16 chunk the first time you come near (`populate`, `Rm.pop`). Saves are run-length binary (`rle`); a 900² world saves to about 0.7 MB.
  - Giant trees (`PLANTS.giant`, `giantSprites`): trunks block three tiles, and crowns draw on top, thinning to a veil when you're beneath.
  - Lifts (`link`, `liftSprite`, portal kind `lift`): hills to the mountains, canyon rims down, mountain summits to the sky, cave shafts to the deep, giant trees to the canopy.
  - Upgrade (`upgrade3`, `fromV1`): an older garden is embedded in the middle of the new meadows. Its cave and sky are kept if visited; otherwise the new ones are linked to its mouths and stair.
- Fixed on the way: `genCave` computed a quantile per tile (a full sort each time): fine at 64², about a minute at 256².
- **People**: gardeners plus philosophers (2 in meadow-like realms, 1 elsewhere). Tapping a philosopher within reach shows a quote from `QUOTES` (public domain) in a bubble: the only text in the garden. People sometimes walk along with you after a greeting, and animals follow after a pat or a snack (`follow`).
- Plants are looked up by 16-tile cells (`plantIndex`/`plantsIn`) instead of scanning every plant.
- **Cell life** (`www/js/cells.js`, mind kind `cells`, morning and evening): a procedural microscope view. A vessel swells with each beat; red cells tumble through it and white cells roll along its wall. Oxygen and glucose drift out to hungry cells, which glow, grow and divide (toward the wound if they're near it). The wound starts with a gap and debris, and mends. Morning: 54→72 bpm and a waking brightness. Evening: 60→48 bpm, violet light and faster repair.
- **Dreamscape** (`www/js/dreamscape.js`): the other.worlds card's 3D background. It flies a looping path past floating islands (ruins, braziers with flickering flames) and through stone-ring tunnels, with far giant creatures and a curious swarm. It uses the vendored three.js and one shared 280×224 renderer; the scene is built on activate and disposed on deactivate. Without WebGL it falls back to the painted world.
- **App icon:** a brain with an eye (`www/icon.svg`, `www/icons/*`, `assets/icon-*.png`, `assets/splash*.png`). The APK build regenerates the launcher icons from `assets/`.

## Garden: framerate, swimming, ten kinds of country, findable ways up and down (2026-11-09)
- **Framerate** (headless profile, walking: draw 6.8 → 3.7 ms a frame):
  - Tall grass no longer sways. It's painted into the map chunks with a static fringe of blades (`paintWild`).
  - Short grass is one cached sprite per tile at one of 7 lean angles (`clumpAt`/`clumpSprite`), instead of ~12 rects per tile.
  - The colour grade is one cached multiply layer (time of day, sunset wash, rain dimness and vignette) plus one screen layer (`drawGrade`/`makeGrade`). It replaces several full-screen passes a frame.
  - The film grain is gone. Ripples skip when no water is in view.
  - The chunk ahead of you is painted one frame early, so walking on never waits for a repaint.
  - Quality steps down by itself when frames run slow (`this.q`): bloom goes first, then the colour drain.
- **Walking:**
  - Tall grass, rubble and mist never block or slow you; they still wear into trails.
  - Water is swum: 72% speed, a new `swim` crawl in the crystal sprite engine (`ANIMS.swim`, animator input `swim: true`, `'stroke'` events), and the sprite cut at the waterline with ripple rings (`drawWalker`).
  - Bridge building is removed.
  - Sprite sheets are re-baked once for the new rows (`VER` c3).
- **Hero animation as in Cave Crawler:**
  - Its animator settings (walk from 7.5 px/s, run from 55, a frame every 5 / 6.5 px) and pace (90 px/s).
  - The animator gets the velocity you ask for, with the facing eased slightly.
  - A footstep dust puff and its soft pixel shadow.
  - The camera snaps so the hero and ground move by whole pixels together; this was the 1-px shiver.
  - The old glitch: tall grass slowed you to 69 px/s, just under the 70 run threshold, so walk and run swapped each time you crossed a tall-grass tile.
- **No overlay animations:** fireflies, morning sparkles, gust streaks, cave dust motes, drifting cloud shadows, the rainbow and the grain are removed. Rain falls in the world; snow falls over the frost country and the mountains; both scroll with the camera. Lights (spire beams, dusk glows, the cave lantern) are world-anchored.
- **Ten kinds of country** (`BIOMES`, `biomePal`, `biomeMap`): meadow, old woods, flower downs, marsh, heath, autumn wood, dunes, ancient grove, frost fields, fungal glade.
  - Each has its own day palette (morning and evening are derived), its own texture set (`tex`; six new sets in `tools/data/textures.json`, with fallbacks until the textures workflow fetches them), its own mist colour and thickness, short-grass density, and wild plants and animals.
  - Borders are noise-warped and dithered.
  - New wild plants: maple, snow pine, giant mushroom, cactus, heather.
  - New ground: `ICE` (frozen water, walkable) and `CHASM` (gorges, painted with red strata and rope bridges).
- **The meadows v4** (`genSurface4`):
  - Three rivers.
  - Marsh pools.
  - Seven gorges, each with a lift down to the canyons at its rim.
  - Sky spires: tall stone horns with a crystal and a column of light visible from far off. Eleven go up to the mountains and two up to the sky.
  - Baskets up four ancient trees into the canopy (`liftSprite('spire'|'shaft'|'vine')`).
  - One gorge, one cave mouth, one spire and one giant tree are always within about 20–45 tiles of the start.
  - Old roads (a spanning tree of all the ways out) join them, with plank bridges over water and gorges.
  - Tall grass covers about 8% of the land instead of more than half; rubble and mist are also thinner in the other realms.
- **Upgrade** (`upgrade4`): a v3 world is rebuilt from its own seed. Sown plants and arrived animals move to the nearest good spot to where they were. Seeds, food and the garden's age carry over.

## Calmer embeds, the horror forge, Hell Maze in Quake's colours (2026-11-13)
- **Vitriol and Cave Crawler cards:**
  - The camera is pulled out: Vitriol's frame fills most of the card's width; Cave Crawler shows the whole cave.
  - The clock runs slower in the card (`window.__TIMESCALE`, 0.72–0.74), and the autopilots react later and play steadier.
  - Vitriol draws its HUD on a canvas the shape of the card (`RENDER.layout`, `window.__HUDCTX`), so every element sits whole in the card.
- **Horror forge** (`www/js/horror.js`):
  - Kinds: zombies, demons, imps, wraiths, abominations, hounds and spiders, at any size (`horror(seed, size, { kind, tier })`).
  - Each monster is built as 3D solids and drawn from 8 angles like Doom's enemies: 5 are painted and 3 mirrored. Pick a view with `viewDir`.
  - The light, cavity, palette snap and ink outline come from Vitriol's crawlerforge pipeline.
  - Animations: idle, walk, attack, hurt and dead.
- **Hell Maze:**
  - Look and feel: Quake/Heretic moods (`MOODS`), torchlight pools, grime and fog.
  - Weapons: a rolled arsenal with affixes (`rollArm`).
  - Destruction: a voxel skin on the walls (`cladWalls`), plus voxel crates that shots chip and blasts crater. Barrels explode, with gibs and burning.
  - Levels: the grid grows with depth and has more loops. New rooms: galleries (a walkway on three sides and a stair up the fourth; the nav grid's second layer) and broken partition walls (`baffles`).
  - Checks: every room, walkway and exit was reachable on 12 seeds × 4 depths.
- **Crypt Hack:**
  - Every monster comes from the forge, themed by zone (`HORDE`) and seen from 8 angles on the isometric screen (`mobDir`, `mobFrame`).
  - Bodies stay where they fall.
  - Views are drawn 2 a frame (`warm`).
- **Crystal Quest:**
  - Horror monsters mix in with the cute ones: about 1 in 5 foes in the world and over half in dungeons (`foeArt`). They lunge, flinch and fall in their own poses.
  - About half the dungeon bosses come from the forge, and so does the villain's Unbound form.
  - Their elements map to the game's (`HEL`): undead → shadow, fire → fire, poison → beast.

## Living cells, worlds built from their words, more erotica, no chickens (2026-11-13, later)
- **cell.life** (`www/js/cells.js`): each card is one of five tissues, with a real capillary bed. An arteriole branches into single-file capillaries, with cross-links between them, and they join a venule. Red cells darken as they unload oxygen; in the lung they brighten.
  - **muscle:** a motor nerve fires; a calcium wave sweeps the fibre and the striations bunch as it contracts; ATP sparks.
  - **brain:** spikes leap node to node along myelinated axons to synapses that release transmitter; astrocytes carry glucose from their endfeet; microglia probe with fine arms.
  - **wound:** bacteria swim and divide; neutrophils squeeze out through the venule wall to hunt them; platelets and fibrin plug a leak; a macrophage clears debris; fibroblasts lay collagen.
  - **lung:** alveoli fill the gaps between capillaries and swell with each breath; O₂ crosses in and CO₂ crosses out; type II cells release surfactant; a macrophage cleans up dust.
  - **gut:** a villus with a brush border; sugars and amino acids go to the capillaries and fats to the lacteal; goblet cells release mucus; the lining migrates up and sheds at the tip.
  - A live caption names each process and the microscope drifts over to look.
  - `p.tissue` forces a tissue; `www/_cells.html` (gitignored) shows all five.
- **other.worlds** (`www/js/dreamscape.js`): the 3D world is built from the card's own words (`WORLD_KEYS`; mindful.js draws them in the same order as before).
  - **star:** red dwarf, twin suns, white dwarf, orange sun, pulsar with sweeping beams, or a blue star in dust.
  - **sky:** violet, a green aurora, the ring of a broken moon, drifting islands, a sun on the horizon, or three moons.
  - **land** (a terrain heightfield): mushroom spires, a crystal canyon that the camera flies down, a waving shallow sea with sun glitter, terraced mesas with long shadows, coral cities with lit windows, or glass dunes.
  - **people:** colour-speech rings, sky whales singing, light waves through moss, breathing sleeper pods, book towers with books circling, robots in gardens, a lantern caravan with tents, or glowing children on the peaks.
  - **custom:** groves, dream bubbles, rising lanterns, song ribbons, a timed eclipse, gates to fly through, or silence.
  - The camera swoops, banks and turns to look at points of interest.
  - `www/_worlds.html` (gitignored) previews it.
- **Erotica** (`tools/data/erotica.mjs`, `buildErotica`/`eroTales`/`buildContemporary` in the builder):
  - More public-domain works, now including:
    - Recently public-domain modern novels: *Lady Chatterley's Lover* and *Women in Love*.
    - *Teleny*, Louÿs' *Aphrodite*, *Lysistrata*, *Venus and Adonis*, Donne, Baudelaire and Rochester.
    - Whole bawdy tales from the Decameron, the Heptameron, Balzac's *Droll Stories* and La Fontaine.
  - Auto excerpts keep the most sensual candidates. Works marked `light` use a ban that still excludes youth, family, captivity, violence and animals but allows feelings.
  - Tales must pass the hard ban plus a tale ban (no girls, maids, virgins, lads or daughters anywhere in the tale).
  - The hard ban now also covers animals.
  - **Contemporary** (replaced on 2026-12-03 by the shelf and AO3 slots, see the last section): explicit, complete, English Original Work stories on Archive of Our Own marked "No Archive Warnings Apply" and clear of `ao3Ban` (minors, school and college, family, force and coercion, animals).
    - Only AO3's own listing is used (title, author, the author's summary, tags, length and kudos), with a link to read the story there. The repo is public, so modern copyrighted stories are never copied into packages.
  - Shares: `reads.erotica` 44 and `reads.contemporary` 16.
- **Oracle:** the chicken augury is removed (builder subs, client, data). Old packages' augury posts render as dice.

## Garden: the dream world (2026-11-15)
The garden is rebuilt as a wordless dream to walk through. Same world sizes; old gardens are upgraded in place (v4 → v5, `dreamify`) and keep everything sown, found and carried.
- **Modules:** `garden-kit.js` (pixel helpers, `glowSprite`, `vivid`), `garden-art.js` (all new sprites), `garden-dream.js` (world additions, `populateDream`), `garden-live.js` (interactions, whales, giants, motes, lights; installed onto `Garden`). `garden-world.js` and `garden.js` call into them.
- **Look:**
  - Palettes are pushed toward richer colour (`vibrant`); the full-screen saturation pass is gone (it was the slowest thing in the frame).
  - Tile edges are soft: higher ground spills a ragged fringe into lower, with rounded corners and a dithered blend between countries (`paintEdges`, skipped for interior tiles).
  - Trees are drawn by `treeSprite`: leaf-puff crowns, tapered trunks, four variants each, a shadow under each. New kinds: cypress, redwood, palm, ginkgo, wisteria, jacaranda, acacia, baobab, mangrove, crystal tree. Some standing trees are re-speciesed so old woods vary too.
  - Lights are cached glow sprites (lamps, windows, neon, treasure, glowing plants and creatures, wisps); caves cut their darkness with cached discs. Forest light shafts, water glints and an aurora (frost dusk, mountains, high sky, star sea) are world-anchored.
  - Motes blow through each country: petals, leaves, dust, spores, embers, stardust (`MOTES`, `REALM_MOTES`). Chimneys smoke.
- **World additions:**
  - **Villages:** 12 on the surface (one within about 60 tiles of the start), two each in the mountains and canyons, cloud houses in the sky and high sky. Houses in the country's style (cottage, timber, stone, igloo, adobe, mushroom, stilt, treehouse, cloud) round a well, with lamps, flower beds, fruit trees, sometimes a windmill, stall or field; joined to the old roads. Villagers live in the houses and go indoors at dusk.
  - **Neon city** (`S.city`, ground `STREET`): about 150 towers on a street grid with a canal, a holo-plaza, signs and lamps. It has its own dusk and drizzle. Lifts: three hatches down to the undercity (`under`, a neon night market), three tubes up to the rooftops (`roofs`, gardens and skywalks over the lights).
  - **Depths:** canyon → `gorge` (violet, glowing river, crystal flora) → `abyss` (lakes of fire that cannot be crossed, embers).
  - **Heights:** sky → `high` → `stars` (always night).
  - **Forest paths:** 46 winding trails with lanterns, a gate where they leave a road, plank bridges, and a place at the end: chest, fairy ring, spirit pond, ribbon tree, lantern shrine or crystal garden.
  - **Treasure:** chests, urns, geodes, capsules and star chests in every realm, glints in the grass. Each chest gives rare seeds, food and a wisp that follows you (up to 12).
- **Living things:**
  - 20 strange creatures by country and realm (kirin, spirit fox, moth deer, mossling, jellies, garden snail, island tortoise, white stag, moon hare, axolotl, crystal crab, kodama, ember bird, angler, manta, flying koi, phoenix, drone, city cat, gecko).
  - **Sky whales** in the sky, high sky and star sea, on rounds set by the clock, some below the islands; tap one and it sings, the others answer, and it comes over.
  - **Giant gardeners** (five, saved in `G.giants`): each footfall sows flowers, shrubs and quick-growing saplings and turns the ground to forest. Tap one and it follows you for a while. What they grow is capped.
- **Interactions (walking and tapping only):** houses, lamps, wells, stalls, windmills, gates, signs, towers, crystals, chests, glints, fairy rings, ruins, creatures, whales, giants; a tap on water skips a stone. People answer with pictogram bubbles (`iconSprite`). There is no text anywhere: `say()` is a no-op and the philosophers' quotes are gone.
- **Performance** (headless, CPU throttled 4×): about 50–58 fps in every realm; the dream layer costs under 1 ms a frame; a chunk repaint with edges is a few ms once a realm's maps exist.
- **Tested:** fresh world (2.4 s to ready), v4 save upgraded with its own plants and seeds kept, all 13 realms entered, taps on chest, house, lamp and giant, giants sowing while walking. Preview pages (gitignored): `www/_gart.html`.

## Garden: menu button and map (2026-11-15)
- **Menu button** (`garden-map.js`, installed onto `Garden`): a small round button in the card's top-right corner. It shows only while you are in control and standing still, and fades the moment you walk. It opens a menu; entries live in `MENU` (only "Map" for now). Adding one is a row there plus a case in `menuDo`.
- **Map:** fills the card and shows the realm you are in at one pixel per tile.
  - Explored ground is drawn in the realm's own palette for the current mode. Unexplored ground lies under soft cloud with the land faint beneath it.
  - Names:
    - Countries on the meadows are always shown; they are named per patch, for example "Whispering Woods", with "Home Meadow" at the start, and are faint where you haven't been.
    - Villages (generated names), Neon City, the ways up and down (coloured by where they lead, labelled with the destination), found ruins and the places at the ends of forest paths are named once you have come near them.
    - Labels never overlap and stay inside the card.
  - **You:** a pulsing marker pointing the way you face; when you are off the card, an arrow at its edge.
  - **Controls:**
    - Pinch to zoom; drag to pan.
    - Double-tap zooms in there; at full zoom it goes back to the whole realm.
    - ‹ › walk through the realms you have visited, each centred on where you last stood.
    - The target button comes back to you; × closes.
  - **The image** is `Wd.minimap(Rm, mode)` in `garden-world.js`, replacing the old unused explored-only minimap. It is built once per realm (meadows: 17 ms, 67 ms at 4× CPU throttle) and kept current a tile at a time by `miniPaint` from `markSeen` and `invalidate`. It is never saved.
  - While the map covers the card, only the map is drawn (under 3 ms a frame throttled).
- **Card:** while the menu or map is open, the 25-second idle timer in `cards.js` doesn't hand the card back to autopilot (`g.holdPlay()`). Going back to autopilot or scrolling the card away closes them.
- **Tested** (Playwright, touch events): button fades in when still and out while walking. Menu opens, and a tap outside closes it without planting. Map: pinch in and out, drag, double-tap, recentre, cycling realms, close. Evening palettes and the night realms render. No errors.

## Hell Maze: grime, sky, horror, a surviving autopilot (2026-11-16)
- **Autopilot:**
  - **Stuck at spawn (about 9% of levels):** a gallery start room could get a central column, pool island or pit, and the player spawned inside it.
    - The start room now never gets a centre feature.
    - The spawn moves to the nearest open floor if the centre is ever blocked.
  - **Sealed rooms (about 9% of levels):** crates and barrels could land in a doorway and wall off the rest of the level.
    - They now keep 3 m (crates) or 2.2 m (barrels) from every doorway.
    - After furnishing, if any room became unreachable, furniture is removed, nearest a doorway first, until it isn't.
    - Measured over 160 levels: 0 bad starts, 0 unreachable exits, 0 cut-off rooms.
  - **Combat:**
    - Movement is now independent of aim (`go()` turns a world direction into forward and strafe input).
    - It steps out of the line of incoming spit (`dodgeDir`).
    - It keeps biters at 4–5 m and spitters at middle range.
    - Below 40% health it backs toward the nearest health (`planHeal`) while still shooting.
    - It never backs into a wall or off a ledge (`canGo`) and flips its strafe when blocked.
  - **Simulated, headless:**
    - Before: 4 deaths in 40 minutes, two seeds frozen at spawn.
    - After: 1 death in 100 minutes across 20 seeds (levels 1, 5 and 7), never stuck, about 5 levels per 10 minutes from level 1.
- **Weapons:**
  - Drawn part by part in a 180×120 buffer: shaded cylinders with a specular line, bevelled boxes, worn wood grain, rivets, bores, gloved hands (and a left hand on the fore-end of long guns). The metals and woods are darker.
  - Then `grimeGun`: a per-weapon field of grit, rust, scratches and old-blood spatter, soot round the silhouette, a dark outline, colours dulled and dithered to 16 steps.
  - Rebuilt only when the weapon's look changes (the strange ones at 12 fps).
  - On the card it takes the light of the sector you stand in, flickers, warms near a torch, and is lit by its own muzzle flash (a ragged pixel star).
- **Monsters:** `grimeSprite` grits every sheet frame once (grit, filth, dried blood thicker toward the feet, duller colours, dither); eyes and glowing parts stay lit. Pre-warmed one frame per display frame.
- **Sky:** three layers over open yards and halls, living between about 25° and 60° (yards are walled about 6 m up).
  - **Far:** gradient, stars, and a moon, blood moon or black sun.
  - **Clouds:** lit from below, drifting.
  - **Near:** giant spires and a hooded colossus with lit windows and red eyes. It is centred 0.82 × your position, so it shifts as you walk.
  - **Lightning:** every 7–19 s a bolt, the sky flaring, and a white flash when you are under the open sky.
  - Hidden when no open sector is within 22 m.
- **Atmosphere:**
  - Darker rooms (sector light × 0.72) and closer fog (1.5–22).
  - Stronger torch pools; about 28% of torches are dying and gutter.
  - Grain and vignette baked into four small frames (one plain draw a frame).
  - A heartbeat pulse under 35% health.
  - Carcasses on hooks dripping into pools, old blood smeared on walls and dragged across floors, and pairs of eyes in dark corners that blink and vanish when you come within 6.5 m.
  - Ash and embers under the sky, dust indoors.
- **Performance:** swiftshader, view frozen: 41–43 fps with everything on (overlays now cost about 1 fps, the gun about 5). Warm-up is the slow part: reading back each new sheet frame costs about 4 ms, so it is spread one frame at a time.

## Hell Maze: the second wave (2026-11-16)
- **Ten new enemies** (`horror.js` kinds plus Hell Maze `ROLES` 6–15). Each level casts the old garrison plus 3–4 of the new ones (more from level 3), chosen by seed. Sheets are built only for the roles a level uses (`this.cast`; crew sprites are lazy).

  | Enemy | Look | Behaviour |
  |---|---|---|
  | Butcher | sack-hooded, leather apron, cleaver and hook | 30% armour, knocks you back |
  | Stalker | tall, faceless, vertical mouth | almost invisible (flickering opacity) until within 4 m, fast |
  | Bloater | swollen, glowing pustules | swells and bursts in acid near you or when killed; hurts you and its own kind |
  | Skitter | flayed head on six finger-legs | packs of 3–5 |
  | Watcher | floating eye trailing nerves | a red aiming thread, then a beam along it: step out of the line |
  | Priest | robe, bone mask, skull staff | raises a nearby corpse or summons two skitters; summoned foes don't count toward the exit |
  | Charger | horned, tusked, plated | wind-up, straight charge (34 damage and knockback), stunned by walls (takes 1.5× damage) |
  | Leaper | crouched, frog-mouthed | pounces in an arc from 3.5–9.5 m |
  | Worm | segmented, ring-maw of teeth | travels hidden under the floor as a dust trail, bursts up within 2.3 m, untargetable while under |
  | Gunner | flesh and iron, cannon arm, fuel tank | lobs mortar shells that lead you and burst on landing |

  - The autopilot sidesteps beam lines, charges and where shells will land.
- **More detail in the models (all games):** veins, spine ridges, six upper and five lower teeth, shackles and stitches on zombies, exposed ribs. Sprites are bigger in Hell Maze (56–72 px). The old kinds keep their names (detail is rolled after the name; checked on 1,592 names).
- **Meltdown** (`melt`, in `grimeSprite`): in about a third of the columns, the lower part of each body run is pixel-sorted by brightness (light sinks), sometimes with a 1–4 px drip below. Glowing pixels are untouched.
- **Levels:**
  - Rooms can now be **wild**: open-sky canyons or caves with cliff walls, dirt floors, rock shelves 0.45 and 0.9 up, boulders, ponds, dead trees (trunks block), heads on stakes and stone heaps.
  - Yards and wild areas spread into an empty neighbour cell (`rm.ext`). A double courtyard gets a railed rampart with a stair at its far end (`rm.walk`).
  - Corridors between two open areas run under the sky with canyon walls. About 60% of windows are wide lookouts (sill 0.95, opening 2.1).
  - New textures: `cliff`, `dirt`.
  - Per 120 levels: 214 wild areas, 73 courtyards (every rampart reachable), 153 open corridors. Over 160 levels, 0 bad starts, 0 unreachable exits, 0 cut-off rooms.
- **Ten new weapons:**

  | Weapon | Kind | What it does |
  |---|---|---|
  | Chaingun | gritty | spinning barrels |
  | Flamethrower | gritty | passes through, sets alight |
  | Railgun | gritty | instant, pierces everything to the wall |
  | Stake gun | gritty | pierces 3 |
  | Saw launcher | gritty | ricochets, cuts through |
  | Chainsaw | gritty | melee, infinite |
  | Mine layer | gritty | proximity mines that arm after 0.6 s |
  | Bile spewer | strange | acid pools that eat feet for 4.5 s |
  | Soul cannon | strange | slow orb zapping everything within 5.5 m, then a 4 m blast |
  | Harpoon | strange | chains a foe and drags it in, ripping it at the end |

  - Each has a view model, pickup art, rounds, and an autopilot score in `bestWeapon`.
- **Perspective view model:** the weapon is still drawn upright in 180×120 and grimed, then laid onto a receding plane (`warpGun`, `gunWarp`). Rows compress toward the muzzle, and the far end is `GUN_FAR` (0.5) as wide as the near end. Result: 180×60 shown at 360×120, half the old height, pointing ahead.
  - The warp is cached per look. Lighting, the flash and glows are applied after it (glows mapped through `gunWarp`).
- **Corner map:** cached and redrawn only when more of the level has been seen.
- **Tested:**
  - **Autopilot (headless):** from level 1, 1 death in 24 min and about 5.4 levels per 10 min; from level 4 with the new cast, 2 deaths in 24 min. Never stuck.
  - **Frame rate** (swiftshader, view frozen): 49–55 fps with everything on.
  - Crypt Hack, Crystal Quest and Hell Maze run without errors.

## Hell Maze: frame rate with monsters, and a standalone page (2026-11-16, later)

- **Frame drops with monsters on screen.** The cause was the sprite pipeline, not the AI. Each monster's look (8 views × poses) was drawn, grimed and melted on the main thread the first time it was seen, and each grimed sprite was read back with `getImageData`.
  - Measured with 14 awake monsters at 4× CPU throttle: 31 fps before, with drawing sprites costing 12.9 ms a frame and the monster AI 2.6 ms.
  - **Fixes:**
    - **Grime in the bake:** the grime pass (`grime.js`, `grimePixels`) now runs on the raw pixels inside the bake, so there is no second readback. `registerPost('hm', grimePixels)` names it, so the bake can run anywhere.
    - **Worker drawing:** a module worker (`horror-worker.js`) draws frames off the main thread. It rebuilds the genome from the seed and posts the pixels back as a transferable. In `horror.js`:
      - `bakePixels` and `canvasOf` split the bake.
      - `framePixels` gives a frame's pixels by seed.
      - `prefetch(anim, k, dir, urgent)` queues a frame; `has(...)` asks whether it is ready.
      - Without a worker, everything falls back to drawing in place, as before.
    - **Half the views:** views 5–7 are mirrors of 3–1, flipped at draw time (`flipV`).
    - **Warm-up per level:** each level warms its whole cast in the background. Up to 2 frames a frame are drawn in place when a needed view has not arrived yet.
    - **Monster AI at 60 Hz:** it now steps at about 60 Hz (`foeAcc`) instead of every 120 Hz physics step.
    - **Texture refresh:** the 3D textures behind sprites refresh once a second instead of every frame.
  - **After:** 42 fps (52 with no monsters). Sprite drawing is down to 0.2 ms a frame, the monster AI to 1.5 ms, and a cold start costs 7 ms a frame instead of 33.
- **Any width:** Hell Maze no longer assumes a 360-wide screen.
  - **Render width:** the 3D picture is ⅔ of the logical width (`RW`).
  - **Centring:** the weapon, its flash and the status bar are centred (`GXO`). The tap-to-switch weapon zones follow the bar.
  - **Film:** the grain and vignette film is half the logical width.
  - **Field of view:** a screen wider than it is tall uses a 64° vertical field of view (about 96° across) instead of 72°.
  - **In the app nothing changes:** at 360×420, `GXO` is 0, `RW` is 240 and the field of view is 72°.
- **Jumping and mouse aim (used by the standalone):**
  - `movePlayer` no longer snaps a rising player back to the floor (only the player's own jump rises), and the head stops at the ceiling.
  - With nothing to lock on to, shots follow the view's pitch.
  - `aimCone` narrows the sideways lock-on.
- **Standalone page:** `node tools/build-hellmaze.mjs` writes `standalone/hellmaze/index.html`, one self-contained file of about 1.4 MB. Netlify's drop deploy takes the `standalone/hellmaze` folder as it is.
  - **Build:** it needs esbuild (`npm i --no-save esbuild@0.24.2`), which the app does not.
  - **Inlined:**
    - The game and three.js, as one module.
    - The monster worker, as a blob (`HORROR_WORKER_URL`).
    - The W46 wall photos, as data URIs.
  - **Screen:** the engine's 360×420 is swapped for a screen 400 high and 480–720 wide, fitted to the window when the page opens (`HM_W`, `HM_H`).
  - **Controls** (`tools/hellmaze/main.js`):

    | Input | Action |
    |---|---|
    | WASD or arrows | move |
    | Mouse (pointer lock) | look; sensitivity and invert Y are saved |
    | Left button | fire; hold for automatic weapons |
    | 1–5, wheel, E, `[`, `]` | weapons |
    | Q | last weapon |
    | Shift | sprint |
    | Space | jump |
    | P | autopilot |
    | F | fullscreen |
    | Esc | pause |
    | New maze | a new seed; `?seed=N` replays one |

  - **Attract mode:** the autopilot plays behind the title card.
  - **Tested (headless):**
    - Pointer lock, walking, strafing, jumping, firing, weapon keys and wheel, the autopilot toggle, pause and resume, a level change, and no errors.
    - Headless Chromium's pointer-locked mouse moves cancel out, so mouse look was checked with real `movementX` events.

## Garden: the metropolis, the works under it, the railway (2026-11-21)
World v6 (`garden-metro.js`, run by `loadGarden` on a v5 save and by `newGarden`). Older gardens are upgraded in place and keep everything sown, found and carried. Each part runs in its own `try`, so one that fails is logged and the rest still happen.
- **Five new kinds of country** (`BIOMES` 10–14, `B_JUNGLE … B_LAGOON`, only on worlds with `S.bv = 2`):

  | Country | Look | Grows |
  |---|---|---|
  | Jungle | steaming green | kapok hung with vines, monstera, orchids |
  | Bamboo grove | jade green | bamboo clumps |
  | Salt flats | white crust round pink brine | saltbush, salt crystals |
  | Ash fields | cinders with glowing cracks, hot springs | ember trees, fire lilies |
  | Lagoon | turquoise water, white sand | coral, palms |

  - **Older worlds:** the patches that become a new country lose their wild plants and animals, and their chunks are grown again as you come near.
  - Each country also has its village style, motes and map names.
- **The metropolis** (`S.metro`; `districtAt(Rm, x, y)` in `garden-world.js`): about 160×136 tiles round the old city's centre.
  - **Districts:**

    | District | Paving | What stands there |
    |---|---|---|
    | High-tech centre | pale stone with seams of light | glass towers and needle spires round the hologram plaza, sky gardens |
    | Neon quarter | (the old city's style) | the old neon city |
    | Old town | cobbles | brick rowhouses, shops, a clock tower and market in its square |
    | Ironworks | concrete | factories, warehouses, gasometers, silos, smokestacks, cranes, cooling towers, coal and carts |
    | Suburbs | asphalt with kerbs | little houses with gardens and trees, parks with ponds |

  - Rivers through it become canals; streets bridge them, except where a street runs along one.
  - **Buildings** are `{t: 'bldg', k, x, y, w, d, h, v}`, drawn by `garden-metro-art.js` `bldgSprite`. They walk, tap, veil and light like towers. Chimneys, factories and cooling towers smoke.
  - **People:** the centre and neon quarter have Sci-fi citizens; the old town, ironworks and suburbs have present-day ones.
  - **Creatures:** each district has its own (`CITY_FAUNA`).
  - **Air:** each district has its own dusk (`metK`): the neon quarter has its drizzle, the centre a little dusk, the ironworks haze.
- **The works under the city** (`genWorks`): three cave-kind realms built on a lattice of corridors and halls.

  | Realm | Built of | Water | Machinery |
  |---|---|---|---|
  | Steam tunnels (`steam`, 192²) | brick, copper pipes, valves, gauges | murky canals | boilers, tanks, pistons |
  | Clockworks (`gears`, 160²) | brass plate and grates | oil pits with catwalks | turning gears, a clock face |
  | Boiler heart (`furnace`, 160²) | basalt | molten iron, not crossable | furnaces |

  - **Drawing:** painted by `paintWorks` (palettes with `steam: 1|2|3`) with no soft edges. Gas lamps light them and vents puff steam.
  - **Treasure:** brass safes, the chest kind `safe`.
  - **Way down:** lift cages (style `cage`) link the undercity, two street corners in the ironworks, and each level to the next.
- **Railway:**
  - **Stops:** a central station in the centre, five towns, and two country halts by ways up or down or forest-path places, chosen to spread round the map.
  - **Towns:** villages the line serves gain a ring of houses and a footpath to their station.
  - **Routing:** A* on 3-tile cells with a turn cost, avoiding water, gorges, rock and protected places. Buildings and portals are never crossed.
  - **Track:** ground `RAIL`, painted by `paintRail`: ballast and sleepers, curves in quarter circles, trestles over water and gorges (`S.railBrW`/`railBrC`). It shows on the map.
  - **Trains** (`garden-rail.js`): two steam trains half a lap apart, to a timetable from `Date.now()`. They ease in and out and wait 9 s at each platform.
    - **Riding:** tap a train standing at a platform near you to get on, and tap again to get off at the next stop.
    - **Autopilot:** it sometimes rides one to three stops.
- **Twenty new creatures** (`garden-fauna.js`):

  | Where | Creatures |
  |---|---|
  | The new countries | parrot, jaguar, tree frog, red panda, crane, panda, flamingo, fennec, fire newt, ash moth, turtle, dolphin, seal |
  | The city | pigeon, dog, raccoon |
  | The works | clockwork beetle, brass rat, cog owl, steam golem |

- **Twelve treasures:** once all 12 wisps are found, a prompt offers a new world (also a menu entry, "New world").
  - **New world:** `renew()` grows a fresh garden from a new seed. Seeds, food and gems come along; the wisps reset.
  - **Stay:** sets `G.offered`, so the prompt doesn't ask again.
- **Map:** names the districts (`districtSpots`), stations (train glyph, "Central Station", "… Halt") and the new realms.
- **Tested (headless):**
  - **Fresh world:** ready in 2.6 s.
  - **v5 save upgraded:** made with the previous commit's code, then loaded: v6, sown plants, inventory and visited realms kept, metropolis and railway built, 16 realms. 1.6 s.
  - Every district, the train passing and ridden, the three works levels, the map, and the prompt (accepting it grows a new seed).
  - **Frame rate** at 4× CPU throttle: 52–60 fps in the city and the works.
  - No errors.

## Rail Raider (in the road racer's place, 2026-11-21)
`railraider.js` and `railraider-art.js`. The `racer` key is kept, so old packages show it; their "Road Racer" titles read "Rail Raider" (`cards.js`), and the builder names it so from now on. `racer.js` is gone.
- **The game:** an original steampunk shooter on rails, in the spirit of the early-90s arcade rail shooters. The cart drives itself; you drag to aim and hold to fire. The twin repeaters overheat.
  - **Stages:** five, in a seeded order:

    | Stage | Setting | Boss |
    |---|---|---|
    | Coal seams | tunnel arch with timber frames and lanterns | armoured locomotive |
    | Foundry | hall with a molten channel | spider tank |
    | Smog line | viaduct over a city of chimneys and airships | airship |
    | Clockworks | brass hall with turning gears | spider tank |
    | Deadwood trestle | canyon, mesas | armoured locomotive |

  - **Enemies:** troopers, bombers lobbing dynamite, drones, bat swarms, turrets, and goons on handcars along the next track. Incoming bolts and dynamite can be shot down.
  - **Junction:** one per stage, with two arrows. Both branches are built and visible until you pick.
  - **Crates:** steam (health), spread shot, rapid fire, explosive rounds.
  - **Boss:** at each stage's end; shoot out its glowing cores.
- **Drawing:** like Hell Maze: three.js at 240×280, nearest filtering, unlit materials with lamplight baked into vertex colours.
  - **Track:** streamed in 40-unit chunks ahead of the cart (rails, sleepers, ballast, tunnel tube or hall walls, viaduct or trestle posts, billboards).
  - **Billboards:** props and foes are sprites painted in code and sooted (`soot`: grit, rust and soot blotches, sepia, Bayer-dithered palette, an ink outline). Foes, shots, crates and effects share a pool of 140 sprites.
  - **Far layers:** panorama rings that turn slower than you do, under film grain, a vignette and the stage's tint.
  - **Mutators:** the colour mutators (acid, negative, mono, party, trails) are off for this game.
- **Tested** (autopilot at 3× speed): coal seams with its boss, then the foundry with its boss, then the smog line. JavaScript costs under 1 ms a frame; the rest is the GPU (swiftshader 24–34 fps at 4× throttle).

## The Author Pit (a new card, 2026-11-21)
`authorpit.js` (the scene) and `authorpit-script.js` (the cast and the script); `cat: 'pit'` in `cards.js`, with its own header and face.
- **In the feed:** shelved since 2026-11-22: it shows only if `settings.authorPit === true`. When on, it comes about the 8th post and then every 29, in every mode (`feed.js`).
- **The cast:** fourteen writers as Crystal Sprite characters, each dressed in colours that suggest them, with name tags: Wilson, Burroughs, Lovecraft, Colin Wilson, Le Guin, Butler, Sartre, Reich, Joyce, Tolkien, Nietzsche, Hesse, Dick and Atwood.
- **The place:** a sunken garden. At its middle is a table with a blank book. Round it: a café, a crypt door, a cut-up table, an old oak, an orgone box, the river with a bench, a chalkboard, and a fire pit.
- **The script:** 154 beats, about 13½ minutes of real time. Each beat is a line of dialogue with an emote, a walk, an act, a door or a stage note.
  - **The six acts:**
    1. The summons.
    2. What shall it be?
    3. Quarrels in pairs (each pair in its corner).
    4. The hinge, where they settle on a book of doors.
    5. The making: fourteen doors, one per writer, shown as pages of *The Book of Doors*.
    6. By the fire.
  - **Light:** it changes with each act, from dusk to night.
  - **The lines** are written for the card in the spirit of each writer's ideas, with a few words of theirs at most.
- **Playing:** it runs while the card is on screen and keeps its place (`localStorage` `pit.beat`). A tap moves it on, and it loops.
- **Tested:** it plays through, all 14 characters bake, the camera follows each pair, and the card shows and plays in the feed. No errors.

## Bladeview (a new card, 2026-11-22)
`bladeview.js` (the scene, the camera, the post pass) and `bladeview-art.js` (the bakes, the sprites, the billboards); `cat: 'blade'` in `cards.js`, with its own header (`blade.view`) and face.
- **In the feed:** the 4th post and then every 19, in every mode (`feed.js`). It is on unless `settings.bladeview === false` (Settings → Extra cards).
- **What it is:** a slow 3D view of a rain-soaked noir city. Each card, and each tap, picks a new place, hour, weather and camera move. The new view comes in on a pixel-sort column wipe.
- **The ten levels**, from the bottom up:

  | # | Level | The view |
  |---|---|---|
  | 1 | The Sewers | a brick barrel vault over black water |
  | 2 | The Works | a machine hall |
  | 3 | Undercity | streets under a concrete slab |
  | 4 | Street Level | wet asphalt, raised pavements |
  | 5 | Lower Walkways | a walkway down the canyon |
  | 6 | The Stacks | walkways higher up the canyon |
  | 7 | Sky Lanes | open air between towers, with traffic |
  | 8 | High Gantries | a gantry high over the street lights |
  | 9 | The Spires | a ledge on a spire |
  | 10 | Rooftop Gardens | planters and tanks over a sea of cloud |

  The blocks are brutalist and Kowloon-stacked. Between them, across the view:
  - **Walkways:** open decks with railings, some hung on rods, and enclosed skybridges with a lit strip of windows. Catwalks cross the works and the sewer channel.
  - **Pipes:** fat runs with flanges, some in bundles, plus runs along the faces and down the tunnel walls.
  - **Wires:** single cables and bundles, loose ends hanging down, and washing pegged out on a few.
- **Weather and light:**
  - Weather: acid rain, drizzle, storm (with lightning), fog, smog, clear, or ash.
  - The hour is night, dusk or dawn; the fog takes its colour from the sky.
  - Light comes from searchlights, refinery flares and steam.
  - The picture is rendered at 192×224 and graded per hour. It is quantised to 18 levels with Bayer dither and grain, from one lookup table, then vignetted.
- **Textures:**
  - Facades, platforms and skies come from Vitriol's Greebleworks, baked in small slices over several frames.
  - They go through the Hell Maze grime pass (`grimePixels` with its new options: gore 0, melt 0) and a pixel-sort streak pass.
- **The street:**
  - Kerb and gutter, worn lane markings and wet patches.
  - Lamps bent over the road; their light, and the stalls' and the neon's, streaks back off the wet asphalt.
  - Rubbish piled against the walls, kiosks with a lit hatch and a small sign, vending machines, bins and burning barrels, awnings over the shopfronts, bollards.
- **People:**
  - Mercforge sprites drawn as civilians, through a new opt-in civilian mode in `mercforge.js`. It is off by default, so Vitriol is unchanged.
  - That file is generated from Vitriol's own tool (its header says so), so the edit lives only in this copy. Re-syncing Vitriol would drop it: port the `civ` parameters (`civHead` and `civClothes`) to the tool, or re-apply them.
  - Hands hang at their sides and swing with the walk. There is no weapon.
  - Outfits: trench coats, long coats, short jackets, hoodies, skirts, work coats and the odd police officer.
  - Heads wear hats, caps, beanies or hoods, or show their hair. Some have a scarf, a shoulder bag or a case.
  - They keep the grit pass. Eight sheets are baked per view.
  - They walk the decks, pavements and bridges, kept at least 12 m from the camera.
  - They are drawn as one mesh per sheet, and each faces the way it moves on screen.
- **Abominations:**
  - In about half the open views, one or two of Vitriol's Crawlerforge horrors hang idle in the far sky. Each is grown big, with 7–11 tentacles that splay, hang and slowly sway, drawn into its own canvas a few times a second.
  - Distance hazes them, they drift and bob a little, and buildings, wires and bridges pass in front of them.
- **Vehicles:** spinners fly their lanes with lights and beacons, and cars run on the street. A blimp carries a rule-110 screen.
- **Signs and screens:**
  - Neon signs are glyph shapes, not real brands, and they flicker.
  - Billboards run small simulations: Conway's Life, Brian's Brain, rule 110 and Langton's ant.
  - Ad strips scroll short poems from an order-1 Markov chain over an original corpus.
- **Cost:**
  - At 4× CPU throttle in software GL, the post pass takes about 1.5 ms of JS per frame. The rest of each frame is the GPU readback.
  - Lights are additive point batches, one per size, and the road reflections are one mesh. A view is about 80–140 draw calls, against about 400 when each was its own sprite.
  - A view takes about 1.5–1.8 s to bake and build. A tap transition takes about 2.5 s.
  - It renders at about 30 fps and stops when the card leaves the screen.
- **Tested:**
  - All ten levels go live with no errors.
  - Eight taps in a row each build a new view; the heap and the GPU's geometry and texture counts stay flat.
  - The card shows, plays and changes on a tap in the feed.
  - Vitriol's own mercs still forge as before.

- **Standalone page:** `node tools/build-bladeview.mjs` writes `standalone/bladeview/index.html`, one self-contained file of about 920 KB. It makes no outside requests.
  - **Deploy:** drop the `standalone/bladeview` folder onto Netlify, or point a Netlify site at the repo with base directory `standalone/bladeview` and no build command.
  - **Build:** it needs esbuild (`npm i --no-save esbuild@0.24.2`), as the Hell Maze page does. Rebuild after any change to the scene.
  - **Inlined:**
    - The scene and three.js, as one module.
    - Greebleworks, Mercforge and Crawlerforge, minified into one classic script. `loadGen` finds them already loaded.
  - **Screen** (`tools/bladeview/page.html`): the render takes the window's shape when the page opens.

    | Screen | Render | Field of view |
    |---|---|---|
    | Wide | 224 high, up to 420 wide | 50° |
    | Phone held upright | 168 wide, up to 364 high | 70° |
    | Otherwise | 224 high | 58° |

    The build swaps `bladeview.js`'s fixed sizes for `BV_RW`, `BV_RH` and `BV_FOV`, so the app is untouched. The canvas keeps that shape at any window size.
  - **Controls** (`tools/bladeview/main.js`):
    - A click, Space, → or Enter: a new view.
    - 1–9 and 0: the next view on that level, from the sewers to the rooftops.
    - A: the slow tour on or off (on by default; a new view every 45 s).
    - F: full screen. H: hide the hints.
    - On a touch screen, a tap moves on, and the hints show only that.
    - The hints and the place line fade when the mouse is still.
  - **Sharing:** the address carries the view (`#s=seed`, plus `&lv=` when a level was picked), so a link opens the same place, hour and weather.
  - **Saving power:** it stops while the tab is hidden.
  - **Tested** at 1280×720 and 390×844: it goes live with no errors and makes no outside requests. A level key, a click and a shared link all work.

## Settings: the extra cards (2026-11-22)
- **Extra cards** (a new group) has a toggle for each card the feed deals itself:
  - Bladeview (`settings.bladeview`, on by default)
  - Vitriol and Cave Crawler (`settings.extGames`, on)
  - The Author Pit (`settings.authorPit`, off while shelved)
- **Jump to:** lists Vitriol and Cave Crawler among the games, with Bladeview and The Author Pit after them. Jumping to one fills the feed with only that card (`feed.js` `specialPost` and `extPost`).
- **Names:** the app's own game names now win over a package's topic names. The W46 package still called the racer "Road Racer"; it now shows as Rail Raider in Jump to, in Game types and on the card header.

## The garden, rebuilt on the Makhana engine (2026-11-26)
The old garden (`games/garden*.js`: the 2D world, the dream layer, the metropolis, the railway, farming and the rest) is gone. In its place:
- `games/mk/`: the MAKHANA prototype's engine, ported as modules.
  - `tex.js`: the texture painter. It paints at 3–4× into a height buffer, lights the paint from the heights, box-downsamples, then Bayer-dithers into a palette.
  - `gl.js`: the tilt-shift WebGL1 renderer. Billboards are stretched by 1/cos(pitch), cliffs and walls are extruded blocks, fog is by depth, and the post pass does depth of field or a tilt-shift strip, saturation, contrast and brightness. It adds an atlas, a sub-texture upload and unprojection to the ground.
- `games/garden/`: the new garden. The GAMES key is still `garden`, so feed cards are unchanged.

| File | What it holds |
|---|---|
| `lands.js` | Palettes, five families (green, rust, desert, ash, frost) with their cliffs, walls and water, 23 biomes, and the island kinds |
| `art.js` | The painters: 64 px ground tiles, about 50 props, village houses, landmarks, city facades and roofs, 12 animals with walk cycles, the giants and the sky |
| `world.js` | The world plan and the tiles, generated per chunk |
| `scene.js` | Paint jobs in a time budget, chunk visuals in three levels of detail, the block atlas, island visuals |
| `atmos.js` | Fog wisps, weather, lights and vignette |
| `gfx.js` | The graphics options |
| `game.js` | The game |

- **The world:** 640 × 640 tiles of 16 px, made from a seed and never stored.
  - **Biomes** sit in regions by family: the old country gone feral in the west, frost along the north, the rust belt in the middle, the glass desert in the south, and the ash country in the east.
  - The 23 biomes:

    | Family | Biomes |
    |---|---|
    | Green | Old Pasture, Tanglewood, Bleak Downs, Lotus Fen, The Old Growth, Drowned Avenues, The Greenwreck |
    | Desert | The Sea of Glass, Redwall Mesas, Bleach Pans, Sweetwater, The Ossuary Flats |
    | Rust | Withered Acres, Carcass Yards, Foundry Nine, Sour Mire, The Pylon Steppe |
    | Ash | Cinder Wastes, The Wound, Mycel Gardens, Crown Boulevard (the city) |
    | Frost | Frostbite Moor, Black Taiga |

  - **Rivers and roads:** three meandering rivers. Roads form a spanning tree over the villages and the city gates, with bridges over the water.
  - **Villages:** 15 villages of weathered houses in the style of their family: cottages and shacks, adobe huts, log huts, bunkers. Each has a well, a water tower or windpump, fire barrels, washing lines, a cart, fences, crops, and villagers.
  - **The ruined city:** a street grid of extruded tower blocks with concrete, brick, rusted-cladding, dead-glass and tile facades, broken tops, fallen lots and overgrown parks.
  - **Islands:** seven floating islands, 170–300 px up (moor, orchard, the last airship, a quiet spire, a pale shelf). Each has a landmark and a rock skirt hanging below.
- **The people:**
  - The walker and the villagers, road wanderers and city scavengers are Crystal Sprite people.
  - Each frame is graded darker and less saturated as it is copied into a slot texture, so many people cost one draw call.
- **The giant gardeners:** three mossy colossi with branch antlers and a lantern. They stride across the green and the rust, about seven times a person's height.
  - They are drawn with a thinner fog and nearer the focal plane, so they loom out of the haze from far off.
- **Animals:** deer, boars, feral hounds, gaunt horses, scrawny cattle, goats, rats, lizards, beetles, crows (which take off), herons and moths (which glow at dusk).
  - They are painted per family palette and spawned by biome.
  - They wander, and most flee when you come close.
- **Playing:** exploration only.
  - Drag anywhere for a stick, or tap a spot to walk there; tap a person to be greeted.
  - Walk into a lift tower's cage and it lifts you up to its island, with the country falling away below. The pad on the island takes you down again.
  - The autopilot wanders between villages and lifts until you touch the card.
- **The view:**
  - It runs in Makhana's DRIFTER look: camera 22°, lens 60°, depth of field.
  - Props standing between you and the camera dither see-through.
  - From an island, the camera draws farther and the fog thins, so the country below shows far off in the haze.
  - The light follows the feed's mode: a pale dawn, an overcast day, a dusk that lights the windows, fires and lanterns.
- **The menu** (☰, top right) holds:
  - **Map:** the world's biomes, with the country you haven't walked dimmed, plus villages, islands, giants and you.
  - **Graphics:** presets (Drifter, Diorama, Miniature, Low Angle, Classic, Crisp HD, Battery Saver, No Blur) and every knob: focus mode, resolution, view size, camera, lens, blur, focus range and distance, saturation, contrast, brightness, depth fog, fog wisps, weather, vignette, fades and frame rate.
  - **Back to** your home village, and **Close**.
- **Saving:**
  - `localStorage` key `garden3`: the seed, where you are, and the chunks you have walked.
  - Graphics are saved in `garden.gfx`.
  - The old garden's IndexedDB save is left untouched and unused.
- **Settings:** the garden plant opacity slider went with the old garden.
- **Cost:**
  - JS is about 1.5 ms a frame. The rest is the GPU, mostly the depth-of-field pass, which is about 34 taps a pixel at 2× resolution.
  - In software GL here that is about 80 ms; a phone GPU does it in a few. Battery Saver and the Resolution slider are there if a phone struggles.
  - Chunk textures and buffers are freed when the card leaves the screen.
- **Tested** with no errors:
  - The start village, the city, all five families, an island, a lift ride up, the menu, the map and the graphics sliders.
  - The autopilot wandering, stopping and restarting, and the card in the feed.

## The garden, bigger and dreamier (2026-11-26, second round)
The Makhana garden grew, got its old dream back, and gained heights and depths. What changed since the section above:
- **The world** is 1024 × 1024 tiles (was 640). It still comes from a seed and is never stored.
- **The dream is back:** 13 healthy biomes in the old garden's spirit, lush and a little uncanny, mixed in with the forgotten country rather than walled off from it. They have their own `dream` family (palette, cliffs, water), lighter fog, clearer skies, a touch more colour in the post pass, and fireflies at dusk.

  | Dream biome | Its own |
  |---|---|
  | Sunlit Meadow, Heather Moor, Cherry Hills, Snowglass Vale | rolling hills; blossom, birch, flower bushes |
  | Bluebell Wood, Ember Wood, Elder Glade, Lantern Fungi | birch, maple, spirit and lantern trees, glowing mushrooms |
  | Emerald Jungle, Whispering Bamboo | palms and ferns, bamboo, lantern shrines |
  | Turquoise Lagoon, Lily Marsh, Pink Salt Lakes | water, reeds, willows |

  - About a quarter of the map is dream country. Villages take after the country they stand in: dream villages have bright roofs, lantern shrines and blossom, and names like Honeybrook and Willowmere.
  - The walk starts in a dream village.
- **Elevation:** every tile has a ground height.
  - The ground rolls in low terraces, and the hills, downs and moors rise higher.
  - **Mountains:** six terraced peaks, about 300 px high. Their shoulders go to bare rock and their heads to snow. You can climb them; from the top the country lies under a sea of haze.
  - **Mesas** are sheer plateaus, and the craters have raised rims.
  - **Steps:** a walker steps up or down 24 px at most, so terraces, rubble and low walls can all be walked over.
  - **Invisible barriers fixed:** the old low cliff blocks are gone, and anything that blocks you is now a visible wall, cliff or deep drop.
- **Canyons:** four long canyons cut 240 px down, with sheer walls and ramps at both ends.
  - Rivers that cross a canyon fall into it as **waterfalls**, and roads cross on plank bridges. You can walk under a bridge on the canyon floor.
  - Each canyon has two **lifts**: a headframe on the rim and a cage hanging over the floor. The ride steps out over the edge, then goes straight down (or up).
- **Caves:** each canyon floor has a cave mouth in its wall. Walk in, the world goes dark for a moment, and you are inside one of four caves:
  - The Crystal Heart, The Glow Grotto, The Sleeping Dragon and The Deep Vaults.
  - They are dark, lit by crystals and glowing mushrooms, with pools, pillars, bats, salamanders, axolotls and snails.
  - Walk into the lit way out to come back.
- **Floating islands:** eight islands, now 560–760 px up. Most are dreamlike: the Wind Temple, the Star Harp, the Floating Bell, the Hanging Orchard and Cloud Meadow, plus Windward Isle, the Last Airship and the Pale Shelf.
  - Each hangs over a deep ragged rock cone, with floating rocks round it and flat clouds drifting below.
  - Some have a pond whose stream runs off the rim in a long waterfall into the haze.
  - The sky up there is paler, with petals, glitter or fireflies.
  - The sky creatures live round and below them: jellyfish, sky koi, mantas and whales.
  - **Lifts go straight up and down:** each island's lift tower stands right under it, with a cable rising out of sight, and the island's pad is at the same spot.
- **Giant trees and canopies:** four giant trunks stand in the forests. A basket lift on a rope rides up about 270 px to a canopy of their own: a leafy floor with a treehouse, ferns, songbirds, squirrels, parrots and tree frogs.
- **Water:** you can **swim**. Wade in and the walker sinks to the waist and swims at about 60% speed, with a splash on the way in.
  - Toxic water still keeps you out.
  - The water's colour now shades gradually from one family's to the next over about six tiles, instead of changing at the border.
- **Treasures:** twelve, each with a landmark and a chest. Walk up to a chest and it opens.

  | Where | Treasures |
  |---|---|
  | In the dream | The Moss Fountain, The Singing Stones, The Root Arch, The Fox Statue |
  | Out in the forgotten country | The Star Obelisk |
  | On the highest summit | The Summit Cairn |
  | Down a canyon | The Canyon Urn |
  | In the caves | The Crystal Heart, The Sleeping Dragon |
  | On the islands | The Wind Temple, The Star Harp |
  | In a canopy | The Owl's Nest |

  - The menu's **Treasures** page names the ones found and hints where the rest lie.
  - Once all twelve are found, **Begin a new world** appears in the menu and starts again from a new seed.
- **Animals:** 60 kinds. They are drawn with padding so nothing is clipped at the sprite's edge; trees, props and the giants are padded the same way.

  | Group | Kinds |
  |---|---|
  | The forgotten country | deer, boar, hound, horse, cattle, goat, rat, lizard, beetle |
  | The dream | fox, wolf, rabbit, hedgehog, squirrel, sheep, cow, cat, dog, raccoon, red panda, panda, jaguar, fennec, capybara, bear |
  | Strange ones (rare) | kirin, spirit fox, moon hare, cloud sheep, stag, moth deer, mossling |
  | Small ground and water creatures | gecko, salamander, axolotl, frog, tree frog, crab, snail, tortoise, turtle, dolphin |
  | Birds | crow, pigeon, songbird, swallow, gull, parrot, owl, eagle, ember bird, duck, swan, heron, crane, flamingo, bat |
  | Insects | butterfly, bee, dragonfly, moth, firefly |
  | Sky creatures | jellyfish, sky koi, manta, whale |

  - **How they move:** walkers and hoppers graze and shy away; swimmers keep to the water; waders keep to the shallows.
  - Flocks peck on the ground until you come near, then all take off together.
  - Passing flocks cross the sky, a hawk or owl circles high, bats come out at dusk (and live in the caves), and insects flutter about their patch.
  - **The crow bug is fixed:** a bird that takes off now keeps flying, climbing to its height and on out of sight, and is let go once it is far away. It no longer hangs in one spot in the sky.
- **The hero:** the character creator starts with **Fnordian** saved as the default hero (`DEFAULT_HERO` in `hero.js`). Removing your hero in the studio brings Fnordian back.
- **Saving:** the save key is now `garden4` (`garden3` is left unused). It holds the seed, where you are (including inside an island, canopy or cave), the chunks you have walked, the treasures found as a bitmask, and how many worlds you have begun.
- **Files:**
  - `lands.js`: the dream and cave families, the dream biomes, the islands, the caves and the treasures.
  - `art.js`: the new flora and landmark painters, the animal cast, clouds, and padding throughout.
  - `world.js`: elevation, mountains, canyons, places (islands, canopies, caves), lifts and treasures.
  - `scene.js`: terrain tops and faces, waterfalls, the water blend, snow and rock, and `PlaceVis`.
  - `game.js`: heights, swimming, rides and caves, fauna behaviour, treasures, and the menu pages.
  - `atmos.js`: petal and glitter motes.
  - The engine's painter (`mk/tex.js`) takes a padding margin, and billboards (`mk/gl.js`) account for it.
- **Freeze fix (same day):** the game could stop while the rest of the app carried on.
  - **Cause:** a rare creature that flies, such as a jellyfish in Lantern Fungi or an ember bird in the jungle or the Pink Salt Lakes, could be spawned through the ground animals' path without what its kind needs to move. Its position became NaN, and the next world lookup threw. The engine catches a frame's error and logs it only once, so the same error repeated every frame and the game stood still.
  - **Fixes:**
    - Every creature now gets what its way of moving needs, whichever list it was spawned from.
    - The world treats a NaN position as out of bounds.
    - A creature that throws, or ends up somewhere that isn't a number, is dropped.
    - The giants, animals, people, spawning, place names, treasure checks and the entity drawing each run guarded. One failure is logged once (`garden: <part>` in the console) and the rest carries on.
  - **Tested** by forcing those creatures in, then running the autopilot at five times speed across three worlds and from an island, a cave, a canopy and a canyon floor. There were no errors and no frame over 400 ms.

## The garden, third round (2026-11-26)
**Fixes:**
- **Sky creatures and the islands:** round an island (and from its bridges), jellyfish, koi, mantas, whales, lanterns and bubbles now fly a wide circle well outside its rim. They stay below its rock by their own height and more, so none clips through or spawns inside an island.
- **Getting stuck:**
  - Before, all four corners of the feet had to be within a step of where you stood, so on a slope a corner could leave you wedged in place.
  - Now the middle of the feet decides where you stand. The feet ahead stop you only at a wall, a prop or ground more than a step above, so you can always walk away from an obstacle.
  - Tested on 35 steep mountain spots: every one can be walked out of.
  - Lakes now lie flat at ground level, with the ground easing down to them, so their banks can be climbed.
- **The view behind things:** a cut-away in the shader. Anything nearer the camera than the walker and higher than their feet dithers away, either inside a circle round them on screen or when very near the camera. City blocks, mesas, canyon walls and terraces no longer hide you, and the canyon floors no longer show huge blurred walls up close.
- **Lights through buildings:** glows (street lamps, windows, fires, beacons, lanterns, glowing creatures) are now drawn in the 3D pass, additively and depth-tested, so whatever stands in front hides them.
  - The glow fades with the fog but carries through it more than the scenery does.
  - It never writes depth, so the depth-of-field pass is unaffected.

**Brought back from the old garden:**
- **Fog that parts:** low banks of dithered mist lie about misty country (pale pastel in the dream, cloud round the islands).
  - You, the people and the animals push the puffs aside as you pass, and they drift back.
  - Banks between you and the camera thin away so they never smother the view.
- **Trees that sway:** brushing past a tree or bush sways it, and trees shake a few leaves loose (petals from blossom).
- **Ripples:** rings spread where you wade in, as you swim, where swimmers go, and now and then on any water nearby.
- **Wisps:** one glowing wisp for each treasure found, trailing after you in a chain, circling and bobbing.
- **Rooftop gardens:**
  - Nine buildings in the ruined city have whole flat roofs with gardens: grass, vegetable beds, flower bushes, small trees, a water tank, washing and a glasshouse on the big ones, behind a low parapet.
  - A gardener or two works up there.
  - A lift on the street runs up each building's face, and you step across onto the roof.
  - Plank bridges join each roof to its nearest neighbour.
- **The undercity:** three lit stairwells in the city streets lead down to a maze of brick halls and brass works under the city. The rooms include:
  - the night market, with stalls and lanterns;
  - the boiler hall;
  - oil pits with great cogwheels;
  - the works.

  Lamps line the halls. Brass rats, clockwork beetles, cog owls, cats and bats live there, and very rarely a steam golem. Its people wear hard hats, visors and brass-buckled waistcoats. Each stairwell has its own way back up.

**New:**
- **Sky bridges:** a spanning tree of plank walkways joins the eight islands.
  - The bridges sag gently between the islands' heights, with lantern posts along both sides and rails.
  - Rocks float beneath, and round landings with a lantern shrine and flowers break up the long spans.
  - You walk straight off an island onto its bridge and off the far end onto the next island. The island, its bridges and the next island are one place to the animals too.
- **People dressed for where they live:**
  - Villagers, wanderers and city folk are dressed for their country: robes and tunics in bright colours in the dream; work clothes in the farmland; wraps and hoods in the desert; coats in the frost; hard hats in the rust belt; masks and gauntlets in the ash; long coats and fedoras in the city.
  - Gardeners work on the roofs, hermits live on the islands, and a tree dweller lives in the canopies.
  - Each context has twenty people, so each is baked once and then comes from the cache.
- **Dreamier dream:**
  - A soft bloom on the highlights and pastel-lifted shadows in the post pass, eased in as you cross into dream country.
  - Pastel mist and tint, clearer skies, and glitter on pollen days.
  - Floating paper lanterns and iridescent bubbles drift over the dream, and the islands have more sky creatures.
  - Strange creatures come about three times as often there.
  - The old garden's dream creatures are back:
    - the glimmerkin, a small glowing forest spirit with a sprout on its head;
    - the phoenix, which circles high;
    - seals in the lagoon.
  - The ash country has fire newts and ash moths.
- **Files:**
  - `live.js` (new): the fog field, the swaying, the ripples and the wisps.
  - `world.js`: walkways and their landings, roof gardens and their lots, the undercity maze, linked places, and flat lakes.
  - `scene.js`: walkway decks, roof and undercity visuals, and the glow, ring and mist sprites.
  - `gl.js`: the cut-away, additive glows, the dream bloom, and billboard skew for swaying.
  - `art.js`: the bridge posts, stairwells, market stalls, boilers and cogwheels, and the new creatures.
  - `game.js`: the rest.
- **Tested** with no errors:
  - In a headless browser: the creatures circling outside an island, walking a bridge onto the next island, wisps, swimming and rings, a tree swaying and dropping leaves, fog pushed about 118 px aside, a roof lift up and down, and the undercity in and out.
  - Error soaks at five times speed from a village, an island, a bridge and the undercity.
- **Cost:**
  - JS is about 4–5 ms a frame.
  - In software GL the GPU part went from about 75 to 110 ms, from the glow pass, the cut-away test and the dream bloom. That is a few milliseconds on a phone GPU, and Battery Saver and the Resolution slider still apply.

## The garden, fourth round (2026-11-27)
- **The see-through view fades instead of dithering.**
  - Whatever stands between the camera and the walker (inside a circle round them on screen, or very near the camera, and higher than their feet) is left out of the opaque pass.
  - After the walker, the creatures and everything behind are drawn, it is drawn again on its own, blended over the scene at an opacity that falls toward the middle of the circle.
  - Blending keeps the depth the post pass reads in the alpha channel. The near band was narrowed so mesa tops at the screen's edge no longer fade.
  - Props near the walker (trees and the like) go through the same two passes, and the old 30% dither for props in the way is gone.
  - The clouds under the islands are now alpha-blended too, not dithered.
- **The fog is the old garden's again:** soft, see-through puffs drawn over the picture with smoothing on, so they are blurry. Each puff falls away smoothly to its edge, with no dithering.
  - They are anchored in the world (projected and sized by distance) and still pushed aside by you, the people and the animals.
  - There are fewer banks and they are lighter, so the screen never clogs. Those coming between you and the camera thin away.
- **The water is the old garden's fluid simulation again.**
  - A height field on 2-px cells covers the water round the walker, more of it ahead. Waves spread, bounce off the banks and die away (damping 0.975 a tick).
  - It is drawn as light and dark glints in a texture laid over the water's surface.
  - Pokes come from wading in, swimming strokes, swimmers, and drops and fish at random.
  - The field slides along with you and keeps its waves; it follows the level of the water nearest you.
- **The lie of the land:** the country is high in the north and falls away to the south.
  - A regional base height runs from about 170 px at the north edge to sea level at the south. Mean ground height by row: 172, 127, 92, 63, 36, 20, 10.
  - Hills are rougher in the north and gentler in the south, and all seven mountains stand in the northern half, taller the further north they are.
  - Rivers run north to south and step down as they go, in small waterfalls. Lakes lie at their country's level.
  - The city stands level at the height of its country, its edge eased into the land round it.
  - Canyons still cut 240 px below the land round them.
  - Islands float at least 360 px above whatever lies beneath them, so the northern peaks never meet their rock.
  - Rock, snow, canyon shading, the place names (Summit, Canyon Floor), the canyon lifts and the camera's sense of being high all read heights relative to the land round about.
  - The map shades by altitude too.
- **Tested** with no errors:
  - The fade in the city and among the mesas, the fog in Lantern Fungi, and swimming with the waves spreading (222 cells moving).
  - All seven summits and the canyon floors reachable on foot.
  - Error soaks from a village, an island and the undercity.
- **Follow-up:**
  - **Props fade whole:** a tree, a pillar or a house standing between the camera and the walker now fades as a whole sprite, easing down to 30% and back up as you pass. Before, the per-pixel cut left a tree's trunk solid and its crown faded, so it looked cut in half. The judgement is per prop, in screen space: it is nearer than the walker and its sprite covers them. Terrain and buildings keep the per-pixel fade.
  - **The giant gardeners blur:** they are drawn with their true depth now. Their thinner fog stays so they still loom out of the haze, but the focus pass blurs them like everything else at their distance. Before, their depth was squeezed toward the focal plane, which kept them sharp.

## The garden: the sky realm, the deep and the neon heart (2026-11-27)
The small floating islands and their bridges, the roof gardens and the old undercity are gone. Two worlds as big as the country replace them, one above and one below. Both are streamed in chunks the same way as the ground (`layers.js`), and the same chunk renderer draws all three.

- **The sky realm (1150 px up):**
  - Ten large floating islands of the dream, 28–48 tiles across. They have terraced ground, ponds, waterfalls off their rims, deep rock cones beneath, and rocks floating round them.
  - The nine tallest towers of the city rise all the way up, and their tops are sky gardens: beds, flower bushes, blossom and glasshouses, lantern shrines, gardeners, and a low parapet.
  - A spanning tree of plank bridges (21 spans in the test world, with a few loops) joins every island and every tower top, with lantern posts along them. All of it can be walked end to end without a load.
  - A cloud deck drifts far below, between the sky realm and the city.
  - The Wind Temple and Star Harp treasures are on two of the islands.
  - Hermits in robes live on the islands. Sky creatures circle each island well outside its rock and below it, and phoenixes and eagles soar.
- **Getting up there:**
  - An elevator runs up the street face of each sky tower: straight up past the lit floors and the skybridges, then a step across onto the garden.
  - A lift tower stands on the ground under each island, with its cable rising out of sight. You come back down the same way.
- **The deep (1000 px down, far below even the canyons):** a vast cavern network.
  - **The Machine Deep** lies under the city's heart: boilers, great cogwheels, pistons, tanks, chimneys, dormant brass automatons, channels of molten slag, lamps, and the undercity's people with their brass creatures.
  - **Under each canyon,** a chain of halls: the Glowing Wood (giant and glowing mushrooms, lantern trees), the Crystal Hollows (crystals and crystal hearts), the Black Lake (dark water and glowing shores) or the Sunken Works (pillars, obelisks, cogs and automatons).
  - **More caverns** lie out between them, joined by wide winding tunnels.
  - Rock walls rise 300–560 px round every cavern, and great pillars climb into the dark, so the ceiling is always out of sight overhead. The walls show no face to the rock behind them, so nothing hides a cavern from the camera.
  - The deep is lit by its fungi, crystals, slag and furnaces, with its own fog, motes, tint and bloom.
- **Getting down there:**
  - A great lift stands over a shaft in each canyon's floor, and three more stand at crossings in the city's heart.
  - The ride goes down the shaft into the dark, then out of the cavern's roof far below and down to its floor. Coming back reverses it.
- **The city:** it is larger (204 × 168 tiles) and is now a living heart inside a ring of ruins.
  - Its 85 lots of lit towers stand 150–930 px tall, faced with dark glass, neon-banded panels and window grids.
  - The nine sky towers reach the sky realm.
  - Glass skybridges cross the streets between neighbouring towers at several heights.
  - Neon signs run down the towers' street faces, with big lit boards high on the tallest.
  - Flying cars run along the lanes over the streets at every height, lights fore and aft.
  - The streets are wet, with lamps in pink, blue and amber, market stalls and crowds in long coats. It rains, under a dark violet sky with a pink horizon.
  - The ruined ring round it is as before.
- **Under the hood:**
  - `layers.js` (new) holds `SkyLayer` and `DeepLayer`. Each has the ground's interface (`chunk`, `cell`, `tileInfo`, `biomeAt`, `baseAt`, `seed`) and its own biomes in `lands.js`, marked `layer` and kept out of the country's map.
  - Chunks in the layers may be wholly empty (open sky, solid rock) and are skipped. Islands hang their undersides from their rims, and bridges are a plank thick.
  - The game keeps a chunk map per layer and draws the ground and the sky realm together when you are up there or riding up. Only the deep is drawn when you are down there.
  - The save records `sky` or `deep` as the place.
- **Tested** with no errors:
  - The neon heart, a sky island, the Machine Deep and the Glowing Wood.
  - Riding a tower elevator up to its sky garden and out onto the bridges, and riding a canyon's great lift down into the deep and back up.
  - Finding the Wind Temple treasure on its island.
  - Error soaks with the autopilot (which takes the lifts by itself) from the city, an island, the Machine Deep, a canyon and a village.
- **Cost:** JS is about 4–5 ms a frame. In software GL, streaming the sky and the ground far below peaks at about 18 ms, and the GPU part is about 140 ms there; that is a few milliseconds on a phone.


## The platformer: a city ending (2026-11-28)

The platformer keeps its play and gets a new look. The levels, the hero's physics, the beatability checks and the autopilot are unchanged; everything drawn around them is new.

- **The idea:** the run is a city ending.
  - At the start it is a murky, living city in cold rain, lit by sodium windows.
  - Flaming spore asteroids begin to fall and the city burns under an ember storm.
  - Further on, fungus, alien flowers, jungle and flesh take it over until it is a vibrant biological nightmare.
  - Progress follows the hero's distance (`tAt(x)`: full change at about 15,500 px, roughly 100 s of running). A death starts the city over.
- **Greebleworks (Vitriol's procedural facades) everywhere** (`platformer-look.js`): the bakes run in small slices and are shared by every platformer card.
  - **Building faces** for the ground the hero runs on, one style per area: slum, undercity, ruin, industrial, megacorp, plus hab for towers.
  - **Deck strips** along every top: concrete, pipes, grating, catwalk, deck. A thin lit lip on each top keeps it readable against the dark.
  - **Also baked:** a ceiling for the tunnels, and decals on the faces (vents, junction boxes, fire escapes, graffiti, shrines, tunnel mouths, breaches; growth later).
  - **Four skies, each with four far-city layers:** cold rain over the city; an ember storm over a ruined skyline; a magnetar sky over a fungal forest; and a jungle canopy under a toxic dusk, which takes turns with the fungus layers.
- **The parallax, back to front:**
  - The sky, crossfaded by mood.
  - Four far layers, each with its own asteroids, burning fires and smoke.
  - A band of haze, then the sand city, its glow, the ghosts on its rooftops and its asteroids.
  - Street fog, then the play layer.
  - In front: hanging cables, pipes and signs (tendrils with lit bulbs, and fronds, later), wreckage below, and weather: drizzle, then ash and embers, then rising spores.
  - Last, the grade: a mood wash, a vignette and film grain.
- **The sand city** (`platformer-sand.js`): a falling-sand grid, 448 × 170 cells of 2 px, scrolling at half the hero's speed and painted ahead from a plan.
  - **Towers** are painted a greebleworks texel to a cell, with setbacks, antennas with blinking lights, and lit windows, a few of which flicker.
  - **What gets painted changes along the run:**
    - Towers come ruined (jagged tops, blown-out holes, scorching), with rubble heaps between them.
    - Then giant glowing fungus, vines with blooms, flower clusters, pools of ooze, and flesh spreading over facades (lit windows become glowing pustules).
    - At the far end, flesh mounds overgrown with jungle.
  - **The asteroids** are traced cell by cell along their paths and strike whatever they meet first, often a tower's side:
    - A crater: grains thrown out as particles, embers and fire left behind, smoke above, glowing spores everywhere.
    - Any part of a structure no longer joined to the ground (a flood fill) falls whole, crushes into the debris below and shatters into coloured sand.
    - The spores seed vines and fungus stalks that grow live, and flesh creeps outward from the craters.
    - Later on, a spore rain falls from the sky and seeds whatever it lands on.
  - **Cell types:** solid, flesh, vine, stalk, cap, bloom, growing tip, rubble, sand, ember, ooze, falling, fire, smoke and spore.
  - **Simulation:** 60 ticks a second over the view plus a margin, in 16 × 16 chunks; chunks where nothing moves sleep.
  - **Drawing:** one `putImageData` for the visible window and a half-size glow buffer drawn twice, soft and wide, with `lighter`.
- **The play layer:**
  - **Hazards and moving parts:**
    - Jump pads are lit plates in the city and bounce shrooms later on.
    - Springs are rusted and spikes are rusted shards; the spikes turn to bone thorns later.
    - Movers have thrusters, and crumbling slabs glow as they go.
  - **Props:** barrels (some burning), vents with warning lights, sodium lamps, broken neon, holo pylons that light up as you pass, and neon signs. Each turns, at its own moment, into alien flowers, glowing fungus, spore pods or a bloom.
  - **Growth on the tops:** moss and flesh crust over the lips, with tendrils, mushrooms and flowers.
  - **Late on:** the walls grow eyes that follow the hero.
  - **Areas** have new names, which change late in the run: Sprawl/Bloom, Underpass/Root Tunnels, Ruins/Overgrowth, Foundry/Hive Works, Skyway/Spore Canopy.
- **Haunted:**
  - Every 7–16 s the lights stutter and the dark comes in for a moment.
  - Pale figures stand on the rooftops and fade as you near; later they are dark watchers with red eyes.
  - Now and then an asteroid lands right in the play layer: a flash, a shake, sparks, and a patch of glowing growth left where it struck. It is only for show and never changes the level.
- **Mutators:**
  - `trails` still smears: the sky and the far city only partly cover the last frame.
  - `hue`, `mono`, `mirror`, `chaos` and the rest work as before.
- **Feed cards:** the bakes also pump on a timer, so a card showing a still (autopilot off) is redrawn once its pictures are ready.
- **Tested** headless with no errors:
  - Runs through the whole change on several seeds and mutators (mirror, chaos, trails, mono, tiny, slow, glass).
  - A death and restart.
  - A tower cut through by a row of strikes, whose top fell and slumped into a heap of sand.
- **Cost:**
  - Bakes total about 0.7 s, sliced; a sky's largest slice is about 40 ms.
  - At 4× CPU throttle in the burning phase, a frame's JS is about 10 ms: sand step 1.7 ms (often two ticks), sand render 1.3 ms, the play layer about 4 ms.
  - Unthrottled it is about 2.5 ms.

## The platformer, second round: faster, greener, shorter tunnels (2026-11-28)

- **Evening's blue-light filter:**
  - The filter is a page-wide layer (`#bluelight`) multiplied over everything. While something under it redraws every frame, the phone has to re-blend the whole screen each frame, which is costly.
  - A heavy game now opts out (`static ownWarm = true`, set only on the platformer for now). While it runs, `modes.js` hides the layer and the game draws the same multiply on its own canvas in `engine.js`. The colour is worked out from the slider, so the look matches.
  - The layer comes back when the game stops. A periodic prune also brings it back if a card vanishes without stopping its game.
  - The trade-off: while the platformer plays, the rest of the screen (top bar, edges of other cards) is not warmed.
- **Resolution and pacing:**
  - The platformer's canvas is drawn at 1.5× at most (`dprCap`; other games keep 2×).
  - If the median frame time over 90 frames is over 24 ms, it steps down to 1.25× and then 1×, for that game instance (`pace()`).
- **The sand city is coarser:** 300 × 114 cells of 3 px (was 448 × 170 of 2 px), so the simulation and the picture have under half the cells.
  - All of the plan's sizes were scaled to match: towers, gaps, rubble, mounds, craters and the grains' speeds.
  - Only the rows on screen are written and uploaded.
  - The glow is a single half-size pass (the quarter-size one is gone).
  - The spore rain is lighter, so fewer chunks stay awake.
- **Less overdraw:**
  - The base colour fills only below the sky, which is opaque.
  - The mood wash is one fill instead of up to three.
  - The grain is baked into three vignette frames that cycle, one full-screen draw instead of two.
  - Building faces are textured only in their top 220 px, with a plain fill below.
  - Asteroid trails emit one puff a frame.
- **Measured** (headless, CPU throttled 4×): a frame's JS went from about 6 to 3.3 ms in the city and from about 10–12.7 to 6.7 ms in the burning phase. The headless frame rate about doubled.
- **The alien forest is green** and grows vines and fungus spires instead of mushroom caps:
  - **The sand city:**
    - Tapering, ridged, pale-green spires with glowing pores and a lit tip, in clusters, grow from the plan and live from spores.
    - Vines climb the towers and now also hang from their roofs, with small glowing buds.
    - The creeping crust is moss, lichen and olive instead of flesh, and the mounds at the far end are moss.
    - Glow, spores and ooze are green.
  - **The far layers:** a toxic dusk over a forest of spires (greebleworks' `spine` flora), taking turns with a jungle canopy in an acid mist. Both skies are darkened toward a deep green dusk.
  - **The play layer:**
    - Small spires and green buds stand on the tops, and green tendrils hang down the faces.
    - The lamps become spire clusters and the signs become coiled fern fronds.
    - Bounce pads become green pods and spikes become dark thorns.
    - The eyes stay.
  - **The rest:** asteroid cores, weather spores, scars and the foreground's late shapes are green too.
- **Tunnels are shorter:** an underpass is now one or two segments of 240–380 px, against two to five segments of 460–640 px before. Over a generated level the tunnels ran 260–840 px (mean 560), a few seconds of running each.
- **Tested** headless with no errors:
  - Seeds 1, 2, 3, 4, 5, 7 and 9, with their mutators.
  - A death and restart, and a tower cut and collapse on the new grid.
  - The evening handoff: the veil hides while the game runs and returns when it stops, and the canvas shows the tint (blue fell from 56 to 38 on average).

## Terraform: a new game card (2026-11-28)

`games/terraform.js`, registered as `terraform` ("Terraform").

- **Play:** a strip of greebleworks city scrolls by and loops round (420 cells of 3 px, about 52 s a lap).
  - **Phase 1:** each tap sends a spore bomb, a moss laser or a swarm of mutant frogs, and the city turns into a verdant jungle.
  - **Phase 2:** when it is all green, the taps send a girder constructor, greeble painting or a swarm of construction drones, and the city is built back.
  - **Then** phase 1 again, round and round.
  - **No interface:** which of its phase's three abilities a tap sends changes at random, every 2.5–6.5 s and now and then after a tap. The score pill is hidden while empty.
  - **Autopilot:** it aims at the top of the on-screen column with the most still to turn, every 0.8–1.5 s. A phase takes it 2–2.5 minutes; tapping is faster.
- **Two pictures:** every cell holds both the city and the jungle and shows one of them, so a phase ends exactly when every cell that differs has turned.
  - **The city:** towers from the platformer's greebleworks facades (fallback facades until they bake), with setbacks, antennas with blinking lights and lit windows, some flickering.
  - **The jungle:**
    - A mossy floor that rolls (noise that repeats with the loop, so there is no seam).
    - Overgrown stumps where the towers stood.
    - Giant trees with flared roots, side branches and leafy crowns, holes in the leaves and glowing fruit.
    - Clusters of fungus spires, hanging vines with buds, and ferns.
  - **The creep:** what has turned spreads slowly to its neighbours, faster past 80%. At 94% a sweep goes round the loop and finishes the rest.
- **The falling sand on top** (a real simulation over the loop at 60 Hz, in sleeping 16 × 16 chunks):
  - Where a cell turns into open air, its material may crumble into a grain that falls and piles: sand and rubble from the city, leaf litter from the jungle.
  - Twice a second a flood fill from the ground covers the view and a margin. Any part of the old picture left without support (a tower's top over a hole eaten through it, a crown whose trunk is gone) turns at once and drops as a falling chunk, which crushes into the debris below and shatters.
  - Bombs throw grains that fly, land and settle into the sand, and frogs eat down through roofs as they land.
  - Resting grains compost into moss (or crumble to dust) and fade, so the picture comes clean.
- **The abilities:**
  - **Spore bomb:** it falls to the tap, bursts with a flash, throws out a crater's worth of grains, and a ragged growth front spreads from it.
  - **Moss laser:** a beam from the sky sweeps across, burning each column green from the top down.
  - **Mutant frogs:** 7–12 of them, some with three eyes, with glowing throats when they croak. They hop about for 7–11 s, each landing a splash of green, then sink into the moss.
  - **Girders:** an orange lattice rises from the street over the nearest tower's span, and the tower fills in behind it, sparks at the top.
  - **Greeble paint:** a spray head zigzags over the spot and the facades come back under it in a spray of neon flecks.
  - **Construction drones:** 5–8 of them, rotors and nav lights blinking. They fly to cells still to build (lowest first), weld, and move on.
  - **Phase change:** the old phase's tools leave.
- **The finishes:** fireflies rise over the new jungle; when the city is back, its lights surge and sparks burst in the sky.
- **Around it:** the platformer's bakes are shared.
  - The cold-rain sky and far city crossfade into the green spire forest and canopy as the strip greens.
  - Haze, drizzle turning to fireflies, the mood's wash, and the vignette with its grain.
  - Like the platformer, it draws at 1.5× at most, steps down if frames run slow, and draws evening's filter itself.
  - Mutators that mean nothing here (gravity, size, swarm, glass, trails, wobble, party, chaos) are not rolled.
- **In the feed:**
  - **Current packages:** while the package carries no terraform posts, a fresh one is dealt into the day feed every 16 posts (`settings.terraformInFeed`, on unless set to false).
  - **Future packages:** `tools/data/config.json` and `tools/build-package.mjs` list it.
  - **Elsewhere:** it shows in Settings → Jump to, with its hint.
- **Tested** headless with no errors:
  - Seeds 1, 2, 3 and 5 (with mirror, slow, invert and mono) through a whole cycle with the autopilot.
  - Each ability fired by hand.
- **Cost:** about 2.6 ms of JS a frame at 4× CPU throttle: drawing 2.0 ms, the step about 0.6 ms (the sand 0.15, the collapse check 0.06).

## Terraform, second version: a simulation in three layers under a storm (2026-11-28)

The first version swapped cells between two prepared pictures. Now nothing is painted in: the city crumbles and the jungle grows by simulation, and the city is then laid back course by course. `games/terraform-sim.js` (new) holds one layer of the simulation; `games/terraform.js` runs three of them with the tools, the storm and the drawing.

- **Three strips in parallax**, each a looping city of greebleworks facades on a street:
  - Far: 2 px cells, 360 × 110, parallax 0.3, fogged.
  - Middle: 3 px cells, 280 × 92, parallax 0.55.
  - Near: 4 px cells, 240 × 84. This is the one the taps act on.
  - A low mist lies between the middle strip and the near one.
- **What happens in a layer (`Layer`):**
  - **Materials:** concrete, glass, steel and the street; soil, moss, vine, wood, leaf, spire, bloom and root; and the loose sand, rubble, glass shards, litter, compost and seeds.
  - **Plants:**
    - Moss creeps over every surface it can cling to (walls, roofs, soil, the street) and rots the concrete it touches.
    - Seeds fall and take on what they land on. On soil or rubble they grow trees (a trunk, two to four branches, leafy crowns that fill out ring by ring), fungus spires, vines or moss. On concrete they grow vines, moss or roots.
    - Vines climb walls and eat into them. Roots crack concrete from inside.
  - **The city crumbling:**
    - Concrete rotted through crumbles: about half goes up as dust, the rest falls as grains.
    - A flood fill from the ground (and soil) over the view drops anything left without support as a falling chunk, which shatters into what it was made of.
    - Resting rubble rots to compost and compost to soil, shrinking as it goes, so the forest grows on low hills.
  - **Rebuilding:**
    - Each tower of the plan is laid course by course from the street up, as raw grey concrete (steel for masts), clearing whatever grows or lies in the way.
    - It is then finished in its facade, with its windows lit.
    - While it is built, the plants wither into litter, the litter and dust are carted off, and exposed soil erodes.
- **Phase 1:**
  - **The tools:**
    - **Spore bomb:** it falls to the tap and bursts, cracking and throwing out the city there, flinging seeds and mossing every surface near.
    - **Moss laser:** it sweeps and drills down through whatever city is under it, mossing the walls of the trench it cuts.
    - **Mutant frogs:** they hop about, eating into the roofs they land on, leaving moss and now and then an egg that sprouts.
  - **The rest of the time:** a spore rain falls, lightning strikes the far strips (and now and then the near one), cracking and seeding them, and moss and plants keep spreading by themselves.
  - **The end:**
    - Past 85%, the last of the near city rots fast from the top down.
    - When none is left: the far cities fall too, a last spore rain falls, fireflies rise.
- **Phase 2:**
  - **The tools:**
    - **Girders:** orange scaffolding rises over the nearest unfinished tower, and the tower rises inside it fast.
    - **Greeble paint:** a spray head cuts the jungle away and finishes raw concrete in its facade.
    - **Construction drones:** each flies to a tower with work to do and lays blocks of the next course (welding sparks), or finishes it.
  - **The rest of the time:** builders lay a little everywhere on their own, much faster past 85%.
  - **The end:** when the near city is built, the far ones are finished too, the last of the jungle withers, the soil is carted off, the lights surge and sparks burst. Then phase 1 again.
- **The far strips keep pace** with the near one: a director measures each strip's progress twice a second.
  - While it greens: lightning strikes the far strips more often, and their city rots faster, the further behind they fall.
  - While it is built: they lay and finish more courses.
- **The storm:**
  - A dark sky, blue over the city and green over the forest.
  - Three decks of cloud from tileable, domain-warped fractal noise (made once), drifting at different speeds and churning between two noise variants.
  - Lightning every 2.5–7 s: jagged bolts, the clouds lit from inside.
  - Rain that thins as the forest takes over.
- **Unchanged:** no interface (random ability switching), the autopilot (it now aims at the column with the most city left, or the nearest tower with work), the evening filter drawn in-canvas, the adaptive resolution, and the feed wiring.
- **Tested** headless with no errors:
  - Seeds 1, 2, 3 and 5, each through a whole cycle with the autopilot. A cycle is about 4–5 minutes of game time on autopilot (sped up in the test); tapping is faster.
  - Each tool fired by hand.
- **Cost:** about 3.9 ms of JS a frame at 4× CPU throttle.
  - The simulation is about 0.9 ms (the grains 0.43, the collapse checks 0.18).
  - Drawing the three strips is 1.2 ms (the far ones are redrawn only when they scroll a column or every few frames).

## Bladeview · Cityscape (standalone preview, not yet in the feed)

- **What:** Bladeview's open views stand inside skylines forged by GREEBLEWORKS · Cityscape Foundry, in place of greebleworks' flat sky with its far city. It is built as its own page for review, `standalone/bladeview-city/index.html` (`node tools/build-bladeview.mjs --city`). The feed card and `www/**` are unchanged, so the APK is not rebuilt.
- **The Foundry as a module:**
  - `tools/bladeview/cityscape-foundry.html` is the tool page as given.
  - `tools/bladeview/extract-cityscape.mjs` turns it into `tools/bladeview/cityscape.js`. It drops the controls, view, loop and palette pass, turns the async layer baking into a generator for Bladeview's time-sliced bake queue, and swaps `forge()` for `forgeCity(options)`, which returns the sky and the layers (base, glow) as canvases.
  - Re-run the extractor after changing the Foundry. It fails loudly if the page's shape moves.
- **`tools/bladeview/cityview.js`, a `BladeView` subclass:**
  - **Matching the view:** each open view forges a city at 320×180, supersampled 2× (a strip 720 wide). Its mood comes from the view's sky mood:
    - Night → Violet Storm or a new Cold Rain.
    - Dusk → Sodium Dusk, Blood Moon or Acid Haze.
    - Dawn → Ash Dawn or Acid Haze.
    - Its architecture is weighted from the view's facade styles.
  - **The layers:** the Foundry's sky is wrapped twice round Bladeview's sky cylinder. Its four layers (megastructures, far, mid, street front) go on nearer cylinders: radius 482, 458, 430 and 400.
  - **Parallax:** each layer follows the camera less than the one behind it, so nearer layers slide past farther ones as the camera dollies, drifts or cranes. The lags are 0.05, 0.14, 0.3 and 0.5, and the sky follows fully.
  - **Haze:** the fog takes the Foundry's haze colour. A haze shell, as thick as the weather's fog, sits between the city and its lights, so the fogged near buildings stand in front of the city instead of being lighter than it.
  - **Lights:** the lights are additive, breathe slowly, and flare with the lightning.
  - **Memory:** only the last three cities are kept, since each is a few megabytes of canvas.
- **Tested** headless with no errors:
  - Every open level, in landscape and portrait.
  - Six views in a row.
- **Cost:**
  - Baking a city takes about 1.5–2 s in headless Chrome. Views come in about 5 s, including the fade.
  - Drawing costs about 0.9 ms more a frame on the software renderer.

## Package refresh: new quotes, new colours, contemporary erotica that arrives (2026-12-03)
- **Quotes:** a new day roster in `config.quoteAuthors`: 80 authors, none of them from the old list or the morning and evening lists.
  - **Kept:** the four the spec names (Robert Anton Wilson, Burroughs, Robbins, *Principia Discordia*).
  - **Writers (32):** Pynchon, Atwood, Henry Miller, Bukowski, Joyce, Pratchett, Kesey, García Márquez, Bulgakov, Delany, Iain Banks, Miéville, Jemisin, Sontag, Audre Lorde, Baldwin, Plath, Bataille, Cocteau, Byron, Djuna Barnes, Ligotti and others.
  - **Philosophers (27):** Heraclitus, Epicurus, Seneca, Epictetus, Montaigne, Spinoza, Voltaire, Schopenhauer, Sartre, de Beauvoir, Arendt, Foucault, Baudrillard, Debord, Benjamin, Žižek, Russell, Krishnamurti, Emma Goldman, Stirner, Byung-Chul Han, Freire, Giordano Bruno and others.
  - **Magicians (17):** stage magicians (Houdini, Penn Jillette, Derren Brown) and occultists (Lévi, Paracelsus, Agrippa, Pico della Mirandola, Hermes Trismegistus, Dion Fortune, Gurdjieff, Ouspensky, Manly P. Hall, Castaneda, Starhawk, Peter J. Carroll, Alan Moore, Grant Morrison).
  - **Chosen by a check:** every candidate's Wikiquote page was run through the builder's parser, and only authors with enough short English lines were kept. Teller, Ricky Jay, Robert-Houdin, Austin Osman Spare, Perec, Vian and Anna Kavan have no page. The last magicians could not be checked from the session (Wikimedia rate limits); a missing page only costs a warning.
  - **Rested, not deleted:** the old list is in `quoteAuthorsRested`.
  - **Per-author cap:** at most `quotesPerAuthor` (40) per author, shorter ones first, so the biggest pages (Russell, Seneca, Sartre) don't drown the rest.
  - **Retries:** Wikimedia's rate-limit reply (plain text, HTTP 200) is now retried with backoff instead of losing the author.
- **Parser fixes (`parseWikiquote`):** these leaked into earlier packages.
  - The contents list is skipped.
  - Translated authors keep the English bullet under the original.
  - Dropped: untranslated French, Latin, German or Spanish lines; source and citation lines ("p. 16", "quoted in", publisher and year); lists of titles.
  - Stripped: "Translation:" prefixes, "(Hays translation)" and "(p. 135)" tails, and the stray space before punctuation that links left behind.
- **Psychedelic visuals (`www/js/psych.js`):** a new bank of 20 palettes.
  - blacklight, ballroom poster, bioluminescence, peacock, candy acid, infrared, aurora
  - toxic bloom, vapour, opal, magma and ice, mushroom forest, ultramarine and gold, cyberdelic
  - prism, tangerine dream, glacier rave, mandarin and jade, orchid, op art
  - Each visual's background is its palette's darkest colour, deepened (no more flat black).
  - Pixel algorithms cycle their palette at one of four rates picked by the seed (still, slow, medium, fast).
- **Contemporary erotica:**
  - **The old way didn't work:** AO3 refuses servers (HTTP 418 from CI, a "bot servers" 429 elsewhere), so W46 had none. The package no longer fetches AO3, and AO3's bot checks are not worked around.
  - **The shelf** (`tools/data/erotica-shelf.mjs`): 42 published works of contemporary erotica (novels, memoirs, essays, guides, anthologies).
    - Each has a short description in our own words and a link to its Wikipedia article (found by search, or a search link). Never the book's text.
    - The descriptions pass both bans.
    - `history.shelf` keeps books from repeating until every one has been shown.
  - **AO3 slots:** half of `reads.contemporary` (16) are read posts marked `ao3slot`, each carrying a shelf book of its own.
    - In the Android app, `www/js/ao3.js` fetches two pages of AO3's public listing of explicit, complete English Original Work, through the phone's own HTTP (`CapacitorHttp`, with the WebView's user agent).
    - It fetches at most every 12 hours (never twice in half an hour), at startup, when the app comes back to the front and when it comes back online.
    - The sort and the pages rotate, so the works change.
    - Each slot is filled with one story; the same story every time that post is drawn. A slot drawn with none in stock keeps its book, so a card never changes under the reader.
    - The web build has no native HTTP and shows the books.
  - **Shared filters:** `www/js/erotica-filter.js` holds the hard ban, `ao3Ban` and the AO3 listing parser. The builder (through `tools/data/erotica.mjs`) and the app use the same file.
    - Never minors, incest, non-consent or animals.
    - AO3 works must be rated Explicit and marked "No Archive Warnings Apply", with a real summary and 800–80,000 words.
  - **Cards (`reads.js`):** a shelf card (kicker "Contemporary erotica · On the shelf · Novel", author · year, the description, tags, "About the book →"). AO3 cards are as before.
  - **Gutenberg outages:** www.gutenberg.org went down for maintenance during this build. Its 503 asks for a six-hour `Retry-After`, which `fetchText` used to honour, so the build slept until its timeout.
    - A server asking for more than two minutes now counts as down, and the request fails at once.
    - `gutText` then takes the texts from Project Gutenberg's mirrors (aleph.gutenberg.org, gutenberg.pglaf.org, xmission) in their directory layout. gutenberg.org isn't asked again that build, nor is a mirror that fails other than with a 404.
  - **Classic works:** when Gutendex is down (it refused the W46 build, losing nine works), the builder searches Project Gutenberg's own catalog feed (`pg_catalog.csv`, fetched once a build), and logs the id it found so it can be pinned.
- **Tested:**
  - Offline build.
  - The listing filter on a synthetic AO3 page: it kept the Explicit, warning-free works and dropped Mature, "Creator Chose Not To Use", step-family, dub-con, too short and empty summary.
  - The slot filling with a fake native bridge: two pages, then a skipped refresh; stable slots; a slot with no stock keeping its book.
  - The cards in Chromium.
  - The new quote parser against 110 cached Wikiquote pages: 28 lines dropped, all citations, untranslated or title lists.
