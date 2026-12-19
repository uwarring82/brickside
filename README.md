# Brickside

[**Play Brickside**](https://uwarring82.github.io/brickside/) · [Lokale Bauwerkstatt für den Mac / Mac setup](mac/README.md) · [Development notes](HANDOFF.md)

A first-person neighbourhood built from original miniature figures, modular brick buildings and vehicles. German opens by default. Tap **? → English** to switch.

## Bo und Mila sprechen Deutsch

Tippe vor der Bäckerei auf **Bauteam**. Bo begrüßt dich. Wähle **Baumhaus**, damit Mila ihre Idee vorstellt. Der runde Pfeil spielt den Satz erneut ab. Mit dem Lautsprecher oben schaltest du den Ton aus oder wieder ein. Du kannst alles mitlesen. Zum Zuhören brauchst du weder ein Mikrofon noch einen eigenen Server.

[Bo anhören](https://uwarring82.github.io/brickside/04/audio/bo-hallo.mp3) · [Mila anhören](https://uwarring82.github.io/brickside/04/audio/mila-hallo.mp3)

## Drei Schritte zum ersten Bau

1. Tippe auf **Bauteam** oder auf Bo und Mila vor der Bäckerei.
2. Wähle einen Bausatz oder schreibe „Ich wünsche mir ein blaues Baumhaus im Park“. Tippe auf **Idee notieren** und dann auf **Bauplan ansehen**. Drehe das Modell und ändere Farbe oder Bauplatz.
3. Erst **Ja, so bauen!** startet die Baustelle. Über **Bauteam → Rückgängig** lässt sich auch ein ersetzter Bau wiederherstellen. Der Stadtplan zeigt deine Bauten.

## Every milestone stays playable

| Stage | What to try |
| --- | --- |
| [04 · German voices](https://uwarring82.github.io/brickside/04/) | Hear Bo and Mila discuss the kit, the plan, approval, construction and undo. Mute or repeat a line. |
| [03 · The building crew](https://uwarring82.github.io/brickside/03/) | Talk to Bo and Mila. Review, rotate and revise a model. Choose one of three plots and explicitly approve construction. |
| [02 · My look and garage](https://uwarring82.github.io/brickside/02/) | Customise your mini-doll. Ride a bicycle, scooter or convertible. Park and get back on. |
| [01 · On foot](https://uwarring82.github.io/brickside/01/) | Visit six furnished ground floors, the fountain, playground and duck pond. |

Use the left joystick to move and turn. Drag anywhere on the scene to look around. The keyboard supports WASD and arrows, Shift to walk faster, M for the map and H for help. G opens the garage and P parks or remounts a nearby vehicle from 02. B calls the builders in 03.

## What the crew can do

The public game recognises a small German and English vocabulary for four kits, five colours and three sites. You can combine them in 60 ways. **Treehouse, ice cream shop, music stage and flower garden** are visible constructions. They are scenery with solid footprints. Suggestions beyond these kits can stay in the notebook for the session.

In 04, Bo and Mila use 18 prerecorded German lines with Speechify's Henrik and Runa voices. Playback begins when you interact with the crew. The recordings and captions ship with the game. Your words, microphone input and AI responses never go to Speechify. English read-aloud, freely generated responses and fallback speech use available local system voices. [Audio production and checks](04/audio/README.md)

A mic button appears only with supported local recognition. Downloading a browser language pack is a separate choice. Typing and tapping work without a microphone. The Pages version never contacts a language model.

The optional [Mac edition](mac/README.md) runs its own copy of 04 on the same Mac as a local Ollama model and optional whisper.cpp transcriber. The model may suggest a design and answer questions. It cannot change a plot, run commands or publish a change. Check the transcript before sending it to the crew and review the plan separately. Try it together first, as local models can make mistakes.

## What stays on this device

No game login, behavioural analytics, public chat or automated submissions. Language, avatar, vehicle preferences, structured draft, approved plots and the last 24 undo steps use browser storage. The game keeps the last ten free-text notes in memory only. They disappear on reload, including when switching languages. Avoid personal details on shared devices. The game does not save audio. Pages and the local Mac server have separate saves. 04 starts from your 03 projects and draft on first launch, then uses its own save. Returning to 03 leaves your new changes in 04. Clearing site data removes local progress.

## Run and test

For the static game use a modern browser with WebGL and a local HTTP server from the project root.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [the game](http://127.0.0.1:8000/). The deployed game has no install step. Development tests use Python 3 and Node.js 24. The browser tests use Chromium and require port 8765 to be free for the simulated Mac service.

```sh
python3 -B -m unittest discover -s mac -v
npm install --no-save playwright
npx playwright install chromium
node --test --test-concurrency=1 tests/*.mjs
```

Three.js 0.160.1 (MIT), Nunito and Fredoka (OFL) are served locally with their licences in [lib](lib/). All town models are generated by the game's own code.
