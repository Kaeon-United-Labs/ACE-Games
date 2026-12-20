# Midgard

What Ace Origins is made to run on, and what another game could use as it is: a package of its own (`template.json`),
named by location in a game's document (`"midgard": "assets/templates/midgard/template.json"`, ACE Liberty 2.7).

## What is in it

- **The player**: how it moves, flies, swims and fights (`player`, with its scripts).
- **What is thrown and what is shown**: `shots`, `bolts`, `fire`, `fx`. The creatures' behaviour (flying, chasing, fighting, how a class of them acts) is in the template's scripts; **the creatures themselves are the game's** (below).
- **The interface**: the HUD, the menus (`hud`, `ui`), the saves and the inventory and quests they keep (`saves`, `rpg`), the sound bank (`audio`) and the voice (`voice`).
- **The scripts for each of them**, as frames (`frame_lib`, `frame_player`, `frame_enemies`, `frame_combat`, `frame_hud`, `frame_menu`, `frame_audio`).

What is the game's own (the world, its places and people, the story and what it is told in) is in the game's `game.json`
and its `assets/content/`.

## What it must be kept with

Everything the template points to is in `content/resources/` here (sounds, the interface's
pictures, the particle sprites), named by its full location from the page, so that this folder can be copied whole into
another game's `assets/templates/`. See `content/resources/CREDITS.md` for where each came from.

## What a game must provide

The template expects the game's document to have, at its top level, `enemies` (the pool of creatures, each with its kind, its stats, its model and its clips: the individual monsters are the game's), `beasts` (optional: the creatures shown in the bestiary), `titlefilm` (optional: the moving picture of the first screen), `game` (the state and scripts that tie the
template to the world: `game.js`, `npcs.js`, `sea.js`, `fish.js`, `director.js`), `defs` (the content: items, abilities,
quests, people), and the world itself (`world`, `things`, `rooms`, ...). The template does not yet have a clean line
between what it takes from the game and what it gives; drawing that line is part of the template's own work (see
`Docs/Notes/Design/Info/Implementation.md`, section 2.11).

## Known limits

Some of what is here belongs to Ace Origins and not to every game: the music and `ui/map.jpg`. They are kept here because the
interface points to them; a game that takes the template shall replace them.
