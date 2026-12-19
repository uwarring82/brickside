# Voices of Brickside · German edition 04

These recordings use two synthetic German catalogue voices from Speechify. Bo uses Henrik (henrik-agent) and Mila uses Runa (runa-agent). The production model was simba-3.5 with language de-DE. The exact lines used for the recordings and their captions live in [dialogue.js](../dialogue.js).

On 19 December 2026 a single [production job](https://github.com/uwarring82/clock-club-4a/actions/runs/50488696684) rendered 18 clips, 1,292 characters in all. All 18 synthesis requests succeeded on the first attempt. Only the scripted lines were submitted. The isolated production branch used Clock Club's existing repository secret. No credentials were copied into Brickside. The game makes no provider requests.

The transferred ZIP was checked against the GitHub Actions artifact checksum. The files are the original MP3s at 24 kHz, mono. Their combined duration is 76.82 seconds. The command `sha256sum -c SHA256SUMS` from this folder checks the published files against those exports.

## Playback checks

- Tap **Bauteam**. Listen to the greeting, replay it, then talk to Mila and select a kit. The previous speaker should stop immediately.
- Open the plan. Tapping colours keeps the current sentence playing. Switching to an occupied plot changes it to a warning. A voice can never approve a plan.
- Start construction, then reopen the conversation or switch to the map. A delayed completion cue must not interrupt you.
- Try mute and reload, a microphone interruption, then English. On an iPhone or iPad, also check hardware volume, audio routing and recovery after locking the screen.

The tests cover playback events and requests in Chromium. A listener should still review pronunciation and pacing on the intended device. See [Speechify language support](https://docs.speechify.ai/build/guides/text-to-speech/language-support) for catalogue information.
