# Brickside 05 · Lokale Bauwerkstatt auf dem Mac

**Deep Cove, North Vancouver** · Mit **T** wechselst du zwischen der Ortszeit mit simuliertem Wetter, fünf Wetterszenen und dem Stundenarchiv. Die lokale Werkstatt lädt keine Wetterdaten aus dem Internet. Press **T** for weather scenes and the archive. The Mac workshop keeps weather offline. The German audio still comes from `04/audio/`.

[English instructions](#english) · [Schnittstelle und Tests](#checks)

Auf dem Mac können Baumeister und Architektin eine Idee auf Deutsch oder Englisch besprechen. Das lokale Modell liefert eine kurze Antwort und einen Vorschlag für Bausatz, Farbe und Grundstück. Nur das Spiel kann den Vorschlag nach deiner Entscheidung umsetzen. Die öffentliche Website hat keinen Zugang zu diesem Dienst.

**Stimmen.** Die öffentliche und die lokale Version 05 enthalten 18 vorab mit Speechify erzeugte deutsche Sätze als MP3-Dateien. Weder Browser noch Mac-Server kontaktieren Speechify. Neue Modellantworten lassen sich auf Wunsch mit einer verfügbaren lokalen Gerätestimme vorlesen. Dafür brauchst du kein Mikrofon. Zum Vergleich bleibt Version 03 unter `http://127.0.0.1:8765/03/` erreichbar.

## Einrichtung

1. Öffne den Ordner des vollständigen Brickside-Checkouts im Terminal. Darin liegen `05/`, `04/`, `lib/` und `mac/`. Du brauchst Python 3, einen WebGL-Browser und für das Gespräch eine aktuelle Version von [Ollama für macOS](https://docs.ollama.com/macos) mit einem bereits installierten mehrsprachigen GGUF-Chatmodell. Die folgenden Befehle verwenden [qwen2.5:7b](https://ollama.com/library/qwen2.5:7b) als Beispiel. Die Programme und Modelldateien werden separat eingerichtet. Der Server lädt sie nicht herunter.
2. Beende eine eventuell laufende Ollama-App. Starte im ersten Terminal einen eigenen lokalen Dienst mit deaktivierter Cloud und ohne Protokollierung der Anfrageninhalte. Lass das Fenster offen.

```sh
OLLAMA_HOST=127.0.0.1:11434 OLLAMA_NO_CLOUD=1 OLLAMA_DEBUG=false OLLAMA_DEBUG_LOG_REQUESTS=false ollama serve
```

3. Öffne im zweiten Terminal den Brickside-Ordner. Prüfe, ob das Modell in der Liste steht. Ersetze bei Bedarf den Beispielnamen durch einen lokalen Eintrag aus der Liste.

```sh
OLLAMA_HOST=127.0.0.1:11434 ollama list
python3 mac/server.py --model qwen2.5:7b
```

4. Gib im Browser auf demselben Mac exakt `http://127.0.0.1:8765/05/` ein. Mit „Ich wünsche mir ein blaues Baumhaus im Park“ lässt sich der Vorschlag prüfen. Schau dir Farbe, Ort und Bausatz vor dem Bauen an. Mit **Ctrl+C** in beiden Terminals enden die Dienste.

**Optionales Mikrofon.** Für lokale Spracherkennung brauchst du [whisper.cpp](https://github.com/ggml-org/whisper.cpp) mit `whisper-cli` im Suchpfad und eine [mehrsprachige Modelldatei](https://github.com/ggml-org/whisper.cpp/blob/master/models/README.md) auf dem Mac. Verwende für Deutsch eine Variante ohne `.en`. Starte den Python-Server mit dem tatsächlichen Dateipfad neu und erlaube dem Browser bei Bedarf den Mikrofonzugriff.

```sh
command -v whisper-cli
python3 mac/server.py --model qwen2.5:7b --whisper-model "$HOME/Models/ggml-base.bin"
```

**Grenzen.** Nach der Einrichtung ist ein Test ohne Internet möglich. Die Aufnahme geht über eine Pipe direkt an das lokale Programm. Der Python-Server speichert weder Ton noch Gesprächsverlauf und protokolliert keine Anfragen. Browser, Betriebssystem und separat installierte Programme unterliegen ihren eigenen Einstellungen. Verwende einen vertrauenswürdigen Mac ohne Weiterleitungen, Tunnel oder Netzwerkfreigabe. Andere Prozesse auf demselben Gerät können lokale Dienste ansprechen. Die Modelle können sich verhören oder unpassend antworten. Mit Kindern bitte gemeinsam ausprobieren und persönliche Angaben weglassen.

Unter `http://127.0.0.1:8765/api/status` zeigt `model` die Verfügbarkeit des lokalen Modells und `voice` die Konfiguration der Spracherkennung. Bei `model: false` prüfe die Modellliste und die Cloud-Sperre im Abschnitt [Checks](#checks). Fehlt der erforderliche Status in einer älteren Ollama-Version, bleibt der Modellzugriff gesperrt. Zum Tippen brauchst du kein Mikrofon.

## English

The local builder and architect can discuss a toy design in English or German. A reply can propose a kit, a colour and a plot. Only the game can place a build after the player decides. The public website has no access to the local service.

**Voices.** The public and local editions of 05 include 18 fixed German lines synthesised in advance with Speechify. Neither the browser nor the Mac server contacts Speechify. New local model replies can be read aloud on demand by an available on-device voice. Playback needs no microphone. For comparison, the earlier game remains at `http://127.0.0.1:8765/03/`.

1. Open a complete Brickside checkout in Terminal with `05/`, `04/`, `lib/` and `mac/` side by side. Use Python 3, a WebGL browser and a current [Ollama for macOS](https://docs.ollama.com/macos) with a multilingual GGUF chat model already installed. [qwen2.5:7b](https://ollama.com/library/qwen2.5:7b) is an example. Install programs and weights separately. The server downloads nothing.
2. Quit any running Ollama app. Start a dedicated local daemon in one terminal with cloud features and request-body debugging off. Leave it running.

```sh
OLLAMA_HOST=127.0.0.1:11434 OLLAMA_NO_CLOUD=1 OLLAMA_DEBUG=false OLLAMA_DEBUG_LOG_REQUESTS=false ollama serve
```

3. In a second terminal at the Brickside root, check installed names. Substitute your installed local model for the example if needed.

```sh
OLLAMA_HOST=127.0.0.1:11434 ollama list
python3 mac/server.py --model qwen2.5:7b
```

4. Type `http://127.0.0.1:8765/05/` exactly into the same Mac's browser. Try “I'd like a blue treehouse in the park.” Check the proposed colour, plot and kit before building. Stop both terminals with **Ctrl+C**.

**Optional microphone.** Install [whisper.cpp](https://github.com/ggml-org/whisper.cpp) with `whisper-cli` on your PATH and a local [multilingual model](https://github.com/ggml-org/whisper.cpp/blob/master/models/README.md). English-only `.en` models do not support German. Restart the Python server with the actual local file path. Grant the browser microphone access if you want to dictate.

```sh
command -v whisper-cli
python3 mac/server.py --model qwen2.5:7b --whisper-model "$HOME/Models/ggml-base.bin"
```

**Limits.** Try disconnecting from the internet after setup. Audio goes straight to the CLI through standard input. The Python server keeps no recordings, conversation history or request logs. The OS, browser and separately installed engines have their own settings. Use a trusted Mac without forwarding, tunnels or network sharing. Local processes on that machine can still call the services. Models can mishear speech and produce inappropriate replies even when the response format is valid. Supervise children's use and leave out personal details.

Open `http://127.0.0.1:8765/api/status` to check model availability and speech configuration. If `model` is false, check your installed name and cloud lock below. Older Ollama versions without the required status leave model access disabled. Typing works without a microphone.

## Checks

From the repository root, with the two servers running, the first check should show `cloud.disabled` set to `true`. The second should show `model` set to `true` for the installed local model and `voice` set to `true` only with the optional CLI and file present. These checks cover configuration. A test conversation and dictation are still needed on the target Mac.

```sh
curl --noproxy '*' http://127.0.0.1:11434/api/status
curl --noproxy '*' http://127.0.0.1:8765/api/status
```

The Python tests run offline with synthetic audio and fake engines. They exercise localhost HTTP, validation and the CLI pipe. They do not measure conversational quality, latency or microphone performance on Apple hardware.

```sh
python3 -B -m unittest discover -s mac -v
```

| Request | Behaviour |
| --- | --- |
| `GET /` | Redirects to `/05/`. Only static files under `05/`, `04/`, `03/` and `lib/` are served. |
| `GET /04/audio/*.mp3` | Serves `audio/mpeg` with single byte ranges for seeking. Valid ranges return 206 and unsatisfiable ranges return 416. |
| `GET /api/status` | Returns boolean `model` and `voice`. |
| `POST /api/plan` | Takes `text` (1–480 characters), `lang` (de/en), `role` (architect/builder) and `current` (null or an object containing kind, color, lot). Returns these three proposal fields plus a plain-text `reply` of up to 180 characters. |
| `POST /api/listen` | Takes `lang` and `audio` (base64 WAV with a 44-byte PCM header, mono, 16 kHz, signed 16-bit, up to 15 seconds). Returns `text`. The in-game recorder stops at 12 seconds. |

Each proposal field may be null. Kits are `ice`, `stage`, `garden`, `treehouse`. Colours are `pink`, `teal`, `gold`, `purple`, `blue`. Friends scenery uses the string IDs `3061`, `3315`, `3932`, `41092`, `3189`, `3185`, `3930` and `3931` with colour `original`. Plots are zero-based. West Square, East Square and the park keep indices 0 to 2. Maple Way 1–4 (Ahornweg) uses indices 3–6. Forest Lane 1–5 (Waldweg) uses indices 7–11. The number on each sign is the index plus one. A turn carries the current design and one message. No previous dialogue is replayed.

POST requests require JSON from the exact game origin. Only one inference or transcription runs at a time. Busy returns 429. Unavailable engines and rejected model replies return 503. The local model call has a 40-second socket timeout and the speech process a 30-second limit. No CORS, authentication tokens, tools, downloads, proxying or cloud fallback are provided.

[Ollama local-only mode](https://docs.ollama.com/faq#how-do-i-disable-ollamas-cloud-features) · [Status and model fields](https://github.com/ollama/ollama/blob/main/api/types.go) · [Structured replies](https://docs.ollama.com/capabilities/structured-outputs) · [whisper-cli](https://github.com/ggml-org/whisper.cpp/blob/master/examples/cli/README.md)
