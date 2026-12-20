# Credits (Midgard)

Everything in this folder is a real file that the template (`../../template.json`) points to. Where it came from; the
rest of the credits are with each game's own content (for Ace Origins: `assets/content/resources/CREDITS.md`).

## Third-party assets

| Assets | Source | Licence |
|---|---|---|
| `audio/music_*.mp3` (the title theme and the tracks of Ace Origins) | Composed and recorded by The Telos Project | the project's own |
| `audio/music_crater.mp3`, `music_crater_battle.mp3`: *The Death of Aase* and *In the Hall of the Mountain King*, from Grieg's *Peer Gynt* Suite No. 1 | the Musopen Symphony (Musopen), from Wikimedia Commons | public domain |
| `audio/music_labyrinth.mp3`: Satie's *Gymnopedie No. 1* | the Musopen recording, from Wikimedia Commons | public domain |


## Made for this project

- `audio/*.wav`: sound effects, synthesised (`make-audio.mjs`, `make-thunder.mjs`, `make-heartbeat-sound.mjs`, `make-whirlpool-sound.mjs`).
- `textures/flare.png`, `textures/smoke.png`: particle sprites (`generate-world.mjs`).
- `ui/*`: the interface's pictures, drawn by `make-ui.mjs`, `make-marker.mjs` and `generate-map.mjs`.

The music in `audio/` and the picture `ui/map.jpg` belong to Ace Origins and are only here because the
template's interface points to them; a game that takes the template for its own shall replace them.
