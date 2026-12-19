# Brickside · 19 December 2026

## Release history and working agreement

The public site follows the root of `main` through GitHub Pages. Each numbered directory contains a complete playable stage with pinned shared assets in `lib/`. The root redirects to the latest. Keep the existing URLs independent and preserve the matching assets. For a new release, copy the latest directory to a new number, edit and test that copy, add it to the README, and update the root redirect in the same commit. Check the Pages deployment and compare live assets with the commit. There is no automated test gate on this branch.

| Step | Scope | Source |
| --- | --- | --- |
| 01 | Walk, touch, shops, home, park and pond | [b2b1db8](https://github.com/uwarring82/brickside/commit/b2b1db8b5eb96f08c934aa609b997f66e1eb6ec1) |
| 02 | Avatar editor, local preferences and three vehicles | [89f9807](https://github.com/uwarring82/brickside/commit/89f9807cdce80a7e597c99c7d7403a07cd91f747) |
| 03 | Talk, design, review, approve, build and undo | [03/](03/) |
| 04 | German speech, replay and mute. Default for Pages and the Mac edition | [04/](04/) and [mac/](mac/) |

## Audio release 04

The new edition imports the saved 03 structured draft, plots and undo history once. Earlier milestones and their assets stay intact. The optional sandbox now opens 04 and still serves 03. See the [German recording notes](04/audio/README.md). Fixed cues use local files. Speech recognition and model-driven text remain independent of those clips.

## Implementation

- `town.js`, `props.js` and `buildings.js` separate roads, shops and furnishings from activities. X points east and Z south. Rigid models are merged with vertex colours. Shadows refresh on construction. Ground-level walking is bounded to 112 × 76 scene metres. Upper floors and playground equipment are decorative. The traffic model uses simple steering and conservative collision envelopes. There is no traffic AI.
- `models.js` and `studio.js` provide original figures, preview and rides. The portrait represents the player in first person. Ride preferences persist, parked locations last one session.
- `plans.js` narrows suggestions to the documented choices. `workshop.js` owns the explicit decision, bounded notes, scene animation and placement. `kits.js` defines six to eight layers per kit. New kits need corresponding schema, labels, parsing, footprint checks and tests.
- `voice.js` restricts browser speech to local services. The same file provides a microphone worklet for the Mac sandbox. The local Python service and frontend must target the same edition. Moving a build forward should include an explicit save migration and a review of the origin and server tests.
- The model sees only the latest submitted idea, selected role, language and structured design. This gives follow-up colour, location and kit changes some context. It has no memory of earlier conversation. It cannot approve, post notes, modify the project or introduce arbitrary meshes.
- The game has no route from private play into the public repository. If a family wants a new kit, discuss it with an adult and separately decide what to implement. Avoid publishing transcripts, audio or child identifiers.

## Validation to continue

1. Test with the chosen local model on a Mac. Check the status indicators, German accents, microphone permission denial, editing before submitting, short turns and behaviour offline. Model quality, recognition and latency remain unmeasured on Apple hardware.
2. Try touch controls on a real phone and tablet. Check frame rate, heat, shadows, text size, browser controls and vehicle comfort. Desktop and touch emulation use Chromium and WebGL.
3. Watch whether a first player can find the crew, change a draft, distinguish a new build from replacement and recover the old one. Ask which new building or interaction matters most. Retain the first four versions for comparison.
