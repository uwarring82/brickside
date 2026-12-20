# Brickside · 20 December 2026

## Release history and working agreement

The public site follows the root of `main` through GitHub Pages. Each numbered directory contains a complete playable stage with pinned shared assets in `lib/`. The root redirects to the latest. Keep the existing URLs independent and preserve the matching assets. For a new release, copy the latest directory to a new number, edit and test that copy, add it to the README, and update the root redirect in the same commit. Check the Pages deployment and compare live assets with the commit. There is no automated test gate on this branch.

| Step | Scope | Source |
| --- | --- | --- |
| 01 | Walk, touch, shops, home, park and pond | [b2b1db8](https://github.com/uwarring82/brickside/commit/b2b1db8b5eb96f08c934aa609b997f66e1eb6ec1) |
| 02 | Avatar editor, local preferences and three vehicles | [89f9807](https://github.com/uwarring82/brickside/commit/89f9807cdce80a7e597c99c7d7403a07cd91f747) |
| 03 | Talk, design, review, approve, build and undo | [03/](03/) |
| 04 | German speech, replay and mute | [04/](04/) and [mac/](mac/) |
| 05 | LDraw figures, vehicles, eight Friends landmarks, twelve building lots, Deep Cove terrain, weather and local clock. Default for the Mac edition | [05/](05/) |
| 06 | Hand building, swing, slide, forest and kayak | [06/](06/) |
| 07 | Christmas Eve deliveries, traffic, pony ride and three more OMR scenes | [07/](07/) |
| 08 | Snow tracks, winter clothes, six rides and 24 numbered models | [08/](08/) |

## 08 · Snow trails

- The new town, outfit and ride preferences read earlier saves on first use and write separate keys. Weather and delivery progress start fresh. The numbered displays omit named doll assemblies. Traffic and players use the vehicle subassemblies without the trailer or scenery.
- Rebuild from a copy of 07 with the pinned library and 13 MPDs listed in [trails-credits.txt](08/trails-credits.txt). Run `python tools/holiday.py CACHE 08` and `node tools/kit-previews.cjs 8125 08` as below. The additional non-driving scenes load on demand.
- Run `node --test tests/trails.mjs` and `node --test --test-name-pattern="08 ·" tests/play.mjs`. Set CHROMIUM_PATH for a non-default Chromium. Impressions are shaded, fading surface marks sampled from street rectangles. They do not deform terrain or change grip.

## 07 · Christmas in Deep Cove

- 07 replaces the fountain with a Christmas tree for this edition. The default snowy Christmas Eve is a preset. Changing weather leaves the game and decorations in place. The seasonal game state is a bounded counter in `brickside.07.parcels`. The first visit imports validated town records from 06 with older fallbacks into `brickside.07.town`. Prior active builds transfer as completed models. The Mac server stays on 05.
- `life.js` runs two separate road circuits. Traffic brakes for the player, parked vehicle and vehicles ahead. Parking across a lane may stop traffic until the player moves away. Pedestrians follow fixed shopfront routes and the children play a repeating ball game. Agents are scripted scenery, with no autonomous planning or crash simulation. The forest ride uses an arc-length path. Riders control pace and dismount at the trailhead. The pony and walkers use articulated approximations. Reduced-motion mode retains the existing render-on-input behavior.
- `christmas.js` runs the three deliveries. The arrow visits a stop and the next tap delivers. The star lights after the return. The ambient toggle also controls synthesized bells. Player-built sets use the twelve stable plot keys. The new scenery sets appear in the workshop only.
- Regenerate the additional geometry from a local cache with Python 3 and NumPy via `python tools/holiday.py CACHE`. Save the three original MPDs from [winter-credits.txt](07/winter-credits.txt) under their set numbers with the .mpd suffix. Save the pinned complete.zip as ldraw.zip. The importer refuses changed hashes, flattens submodels, omits the individual mini-dolls, uses existing 06 parts where possible and records additional authors. The catalog retains original placement rotations, including MPD rounding. The file obtained for 41040 at media/omr_models/227/41040-1.mpd identified itself internally as 40140 Flower Cart and was excluded.
- To regenerate just the three previews, serve the repository on port 8125 and run `node tools/kit-previews.cjs 8125 07` with Playwright and Chromium installed. Use `node --test tests/holiday.mjs` and `node --test --test-name-pattern="07 ·" tests/play.mjs`. Verify on physical mobile hardware before making frame-rate claims.


## Release 06 · Public browser game

[06](06/) remains available. Prior directories and the Mac service are unchanged. The first 06 visit copies validated plots from 05 (fallback 04 or 03) to `brickside.06.town`. Builds under construction in 05 transfer as complete. Avatar, sound, weather and view preferences remain shared. No new network service or credentials.

- `grid.js` validates five-integer placement records [column, row, shape index, quarter turn, colour index]. Replay computes the first supported level on a 16 × 12 plate. Maximum 256 bricks and ten courses per lot. Overhangs require one attached stud. There is no structural solver. Edit a custom site via `bench.js`. Undo the last brick there. The crew replacement dialog can replace a manual model and its own undo restores that model. New manual edits retire older crew undo entries for the same site.
- `outings.js` controls the seat pivot, damped pendulum, timed climb, gravity along the segmented chute, moving hulls and steering. The playable boat launches along a narrow straight channel. The paddle area is bounded. Return to dock resets the boat. Sailboat paths follow wind-scaled loops. Water physics and limb contacts are approximations.
- `landscape.js` uses a local sun shadow map and a cached overhead depth pass for snow exposure. The roof pass omits moving vehicles. Powder is a surface shader, with no added volume. Shoe marks sample ground elevation on foot and fade over 32 simulation seconds. No persistent weather history. Cedar Drive is fictional and the terrain blend accommodates its turnaround.
- Run `node --test tests/cove.mjs` and with Playwright and Chromium installed run `node --test --test-name-pattern="06 ·" tests/play.mjs`. Physical iPhone frame rate, battery consumption and GPU memory still need device checks. To extend to the optional Mac workshop, update its static route allowlist and model schema together and rerun sandbox tests.

## Deep Cove release 05

The static game includes its geometry, terrain, solar model and forecast replay. German speech reuses the pinned 04 audio. The 05 save starts with a sanitised copy of 04, or 03 when 04 is absent. The Mac server also serves both earlier workshop editions. Its same-origin policy is unchanged. Only the ordinary static edition offers an explicit one-shot request to Open-Meteo.

- `ldraw.js` decodes indexed meshes. Positions are thousandths of an LDraw unit and normals are signed multiples of 1/127. Colour 16 inherits the chosen paint. Part axes are converted per assembly. The convertible uses 150 placements from the compact Beetle below the roofline.
- `models.js` uses the Friends mini-doll template 92198c01 for attachment points. The printed tops keep their patterns when recoloured. Wheel pivots, handlebars and the steering wheel are separate from the baked chassis.
- `driving.js` integrates a rear-axle bicycle model and uses Ackermann angles for the car. Wheel roll comes from accepted arc length divided by tyre radius. `tests/driving.mjs` checks forward and reverse travel, obstacles, self-centring and inside versus outside wheels. The exterior camera follows the player and can orbit independently of steering.
- `ambience.js` builds a local Web Audio graph after a gesture. It responds to the shore and fountain, weather, daylight, indoor locations and vehicle speed. Dialogs fade it out and hidden tabs suspend playback. The ambient toggle is independent of the voice control.
- `landscape.js` interpolates the elevation grid, levels the walking area and blends the shore into the relief. The origin near Gallant Wharf lies between posts at 49.3267° N, 122.9490° W. Scene +Z points north and −X points east. The map follows the camera at yaw zero, looking south. The OSM shoreline is distributed separately in `shoreline.json` as east-west water intervals per HGT row. One scene metre represents one local metre for the terrain. Exact cadastral positions and surveyed bathymetry are outside this model.
- `layout.js` defines the three junctions, the map and driving limits, eight landmarks and twelve stable lot indices. The two streets extend 82 metres inland from the central junction to the riding camp. The first three plots keep their save keys. The old park pad moves four metres away from the extended roadway. The five plots facing Forest Lane rotate a half turn, including the build camera. Keep `mac/server.py` and the lot parser in sync with this list.
- `buildings.js` uses each LDraw model once in the fixed scene at 0.017 metres per LDraw unit. For the house and café only, the front door and its attached pieces are turned on their hinges. Per-part boxes determine walking obstacles and overhead cover. Distant scenery uses oriented boxes for the bricks. User-created builds still fit a single site.
- `assembly.js` loads shared geometry and the local sets once, then instances each part and colour combination. The archive transforms are preserved relative to the set. Placement order is stable by lower surface height. `construction.js` animates a single part, supports manual steps and stores the last settled index per lot. Dialogs suspend builds. Replacing or undoing a plot cancels its active animation. The finished voice line runs only after the final placement. `tests/friends.mjs` checks the allowlist, source records and mesh references.
- `weather.js` separates the default seasonal simulation, fixed presets, archived GEM HRDPS forecast and current model snapshots. The local and snapshot modes update the sun every minute. The clock uses [BC Pacific time](https://news.gov.bc.ca/releases/2026AG0013-000209), UTC−7 since March 2026, even with older time zone databases. Earth Twin uses UTC. Outside its 2000–2030 range the rendering uses the matching date in 2028. A stale or failed request leaves the previous scene in place.
- `tests/play.mjs` covers the offline path, archive, stale and fresh snapshots with mocked responses, model and terrain data integrity, save migration, crew, pier, garage, driving views and Web Audio output. `tests/sandbox.mjs` runs the Mac flow on an ephemeral port with a test-only origin substitution.

### Recreate 05 assets

No generation step is needed to play. To regenerate, use Python 3.11+ and the local GitLab checkout of `ldraw-prototype` at `52b6b2651f1840ecc3d41aff7ec6edea9bbd6ae8` (branch `brickside-deep-cove`) with its pinned 2026-09 library under `.cache/library/ldraw`. The model sources are in `models/modified/brickside`. The first command below recreates those eight attributed LDR files and their six additional DAT files from the gallery and six checksum-pinned OMR downloads. Skip it when the files are already available. The exporter uses Brickroom's PartLibrary reader. It records the LDR paths, source digests and transforms in `05/kits.json`. The game runs from its static export without direct filesystem or external LDraw access. Copy [Earth Twin solar.js](https://github.com/uwarring82/earth-twin/blob/4163cecbb1636642b85232df7ceb96576dffe9a6/src/solar.js) unchanged to `05/solar.js`.

```sh
python3 -B tools/friends.py /path/to/ldraw-prototype /tmp/brickside-omr /path/to/ldraw-prototype/models/modified/brickside
python3 -B tools/parts.py /path/to/ldraw-prototype
# With the game served at 127.0.0.1 on port 8125 and Playwright installed
node tools/kit-previews.cjs 8125
curl -fL https://s3.amazonaws.com/elevation-tiles-prod/skadi/N49/N49W123.hgt.gz -o /tmp/N49W123.hgt.gz
curl -fL 'https://historical-forecast-api.open-meteo.com/v1/forecast?latitude=49.3267&longitude=-122.9490&start_date=2026-07-14&end_date=2026-07-15&hourly=temperature_2m,precipitation,wind_speed_10m,cloud_cover,snowfall,weather_code&timezone=GMT&models=gem_hrdps_continental' -o /tmp/gem.json
curl -fL 'https://api.openstreetmap.org/api/0.6/map?bbox=-122.951,49.320,-122.925,49.335' -o /tmp/cove.osm
curl -fL 'https://api.openstreetmap.org/api/0.6/map?bbox=-122.941,49.311,-122.886,49.365' -o /tmp/arm.osm
python3 tools/valley.py /tmp/N49W123.hgt.gz /tmp/gem.json /tmp/cove.osm /tmp/arm.osm
```

The OSM map endpoint reflects later edits. Retain the shipped shoreline for an exact replay of this edition. See [05/sources.txt](05/sources.txt) and [05/credits.txt](05/credits.txt) for attribution and limits.

## Audio release 04

The 04 edition imports the saved 03 structured draft, plots and undo history once. Earlier milestones and their assets stay intact. The 04 audio files remain in their original location. See the [German recording notes](04/audio/README.md). Fixed cues use local files. Speech recognition and model-driven text remain independent of those clips.

## Original workshop implementation (03 and 04)

- `town.js`, `props.js` and `buildings.js` separate roads, shops and furnishings from activities. X points east and Z south. Rigid models are merged with vertex colours. Shadows refresh on construction. Ground-level walking is bounded to 112 × 76 scene metres. Upper floors and playground equipment are decorative. The traffic model uses simple steering and conservative collision envelopes. There is no traffic AI.
- `models.js` and `studio.js` provide original figures, preview and rides. The portrait represents the player in first person. Ride preferences persist, parked locations last one session.
- `plans.js` narrows suggestions to the documented choices. `workshop.js` owns the explicit decision, bounded notes, scene animation and placement. `kits.js` defines the four original designs. Stage 05 places their individual meshes through the same construction controller as the numbered models. New kits need corresponding schema, labels, parsing, footprint checks and tests.
- `voice.js` restricts browser speech to local services. The same file provides a microphone worklet for the Mac sandbox. The local Python service and frontend must target the same edition. Moving a build forward should include an explicit save migration and a review of the origin and server tests.
- The model sees only the latest submitted idea, selected role, language and structured design. This gives follow-up colour, location and kit changes some context. It has no memory of earlier conversation. It cannot approve, post notes, modify the project or introduce arbitrary meshes.
- The game has no route from private play into the public repository. If a family wants a new kit, discuss it with an adult and separately decide what to implement. Avoid publishing transcripts, audio or child identifiers.

## Validation to continue

1. Test with the chosen local model on a Mac. Check the status indicators, German accents, microphone permission denial, editing before submitting, short turns and behaviour offline. Model quality, recognition and latency remain unmeasured on Apple hardware.
2. Try touch controls on a real phone and tablet. Check frame rate, heat, shadows, text size, browser controls and vehicle comfort. Desktop and touch emulation use Chromium and WebGL.
3. Watch whether a first player can find the crew, change a draft, distinguish a new build from replacement and recover the old one. Ask which new building or interaction matters most. Retain the first five versions for comparison.
