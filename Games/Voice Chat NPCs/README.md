# Voice Chat NPCs

A first-person walk on a flat plain, a kilometre by a kilometre, in a black void with no sky, among five people who hear you.
Speak into the microphone: what you say is made into text, written in the game's document, heard by whoever is near, and answered by them, aloud,
in their own voice, from where they stand, while you go on walking. Nothing pauses and nothing is shown in a box.

It is a game made of nothing but ACE Liberty components: `game.json` (the document, scripts included), its `assets`, and a small speech server that you run on your own machine.
Everything stays on your machine, with one exception: your browser's speech recognition (see *Hearing you*).

## What you need

- **[Ollama](https://ollama.com)**, running, with the people's model: `ollama pull qwen3:8b` (any model Ollama has will do: change `services.model` in `game.json`). About 5 GB, and a graphics card is best.
- **[Node.js](https://nodejs.org)** for the speech server (tried on 22).
- **An ACE Liberty player for Babylon** (the Babylon adapter and its `index.html`) to open `game.json` with, served from `localhost` (a browser will not fetch a document from a file). `assets` goes next to `game.json`.
- **Chrome or Edge**, which have speech recognition, and a microphone. Headphones are best (see *Not hearing itself*), though the game does not need them.

## Running it

    ollama pull qwen3:8b               (once)
    cd server
    npm install                        (once)
    node server.mjs                    (the speech server: the first run downloads its voice model, about 330 MB, to server/cache)

Then open `game.json` in the player, press Start, and allow the microphone.
WASD walks, the mouse looks, Shift runs (no jumping and no flying: it is a walk), Esc gives the mouse back and a click takes it again.
Speak to whoever is near; say a name ("Hale, ...") to call someone who is farther off.

The corner of the screen says what the microphone is doing (`listening`, `Maren is speaking` ...), and for a few seconds what it heard,
which is for you to see that your words were made out. It is not a dialogue box.

## How a thing said becomes an answer

1. The `listen` component (ACE Liberty 2.3.34) changes its `revision` for each thing the player says. A script writes the words in the entity `conversation`, with a log of the last forty lines.
2. Whom it was said to: the one called by name, if within 45 m; else the nearest within 16 m, those the player faces counting as nearer, and the one talked to last as nearer still. One person answers: five voices at once is not a conversation.
3. That person asks Ollama: an `http` POST to `/api/chat` with who they are, what has been said between them and you, and `think: false` and a short answer, so that it comes in about a second. A newer thing said while they are thinking replaces the question.
4. The answer is cut into sentences. Each is sent to the speech server (an `http` POST to `/v1/audio/speech`, answered in base64), one sentence ahead of the one being heard.
5. A sound that arrives becomes an `audio` entity at the speaker's mouth (spatial: it comes from them, and goes as they go), from a `data:` location made of the answer, and is taken away when it ends.

The five (Maren, Hale, Wren, Ione and Elan) are Rocketbox models that stroll about where they began, come round to face the one who speaks to them, and use the talking clip while they speak.

### Hearing you

`listen` is the browser's own speech recognition. Chrome and Edge make out the words by sending your audio to their maker's speech service; nothing in this game does.
If you would rather not, there is no other way to speak to the people in this version.

### Not hearing itself

The microphone hears the speakers. The document keeps that out of what it takes for yours:

- **The ears shut** (`ears.listen.mute`) while anyone is about to speak or is speaking, and for 0.9 s after, so that a tail of sound or a room's echo is gone. A muted `listen` also throws away what it had half heard.
- **A thing heard that is nearly all words of what was just said** (the last 25 seconds) is thrown away (`conversation.ignored` counts them).
- **The ears are muted until you have acted** (a page may not begin sound or the microphone before).

The price is that you cannot speak over someone: they finish, and then you are heard.

## The services

The document names them in `services` (in `game.json`, the entity `services`):

| Field | Default | What |
|---|---|---|
| `chat` | `http://localhost:11434/api/chat` | Ollama |
| `model` | `qwen3:8b` | the people's minds |
| `speech` | `http://localhost:8880/v1/audio/speech` | anything that answers the OpenAI-style speech request |
| `speechModel` | `kokoro` | the model named in that request |
| `hear` | 16 | how far a voice carries (m) |
| `call` | 45 | how far a name carries (m) |
| `earshot` | 70 | how far a speaker is heard (m) |

`server/server.mjs` is [Kokoro](https://github.com/hexgrad/kokoro) (82M parameters, on the CPU, no Python): a sentence is made in about a second. It answers `POST /v1/audio/speech`
(`{ "input", "voice", "speed" }`, with a WAV for an answer) and `GET /v1/audio/voices`, one request at a time, on port 8880 (or the first argument).
Each person's voice is a Kokoro voice name, in their `voice` field in `game.json` (`af_nicole`, `am_michael`, `af_bella`, `bf_emma`, `bm_george`; the server lists all 28).

Ollama has speech models of its own (`phonon`) that answer the same address (`http://localhost:11434/v1/audio/speech`, `speechModel: "phonon"`), but at the time of writing they need Apple Silicon
(`ollama pull phonon` on Windows says it wants MLX). When Ollama has them for your machine, set `speech` and `speechModel` and the speech server is not needed.
Kokoro-FastAPI and Piper servers answer the same address too.

Ollama must be willing to be called by the page: its default allows pages served from `localhost`. A player served from any other address needs `OLLAMA_ORIGINS` set to it.
The speech server is open to every origin (and to every machine on your network: it listens on all interfaces).

## What it asks of an adapter

`listen` (2.3.34), `http` with `responseEncoding: "base64"`, an `audio` made at run time from a `data:` location, spatial, `world.fog`, and a cover with a Start button. A machine with no speech recognition says so
(`listen.state.supported`) and the corner line says it. Only the Babylon adapter has `listen` so far.

## Credits

| What | Source | Licence |
|---|---|---|
| The people: `assets/content/resources/characters/*.glb` (mesh, skeleton, textures, and the clips Idle, Idle_Talking, Walk, Jog) | [Microsoft Rocketbox Avatar Library](https://github.com/microsoft/Microsoft-Rocketbox), as made for Ace Origins | MIT (`characters/License.txt`) |
| The floor: `textures/wall_*` | [Poly Haven](https://polyhaven.com), *plastered_wall_04* | CC0 |
| Voices: Kokoro 82M, through [kokoro-js](https://github.com/hexgrad/kokoro) | hexgrad (the model), the kokoro-js and Transformers.js authors (the runtime); downloaded by the speech server on its first run | Apache 2.0 |
| The people's minds: `qwen3:8b`, through [Ollama](https://ollama.com) | Alibaba Cloud (Qwen), pulled by the player | Apache 2.0 |

No sound, music or picture is made for this game: what is heard is made by your machine as you play.
