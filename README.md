# You're Late

A first-person game you play by talking. It is two in the morning, it is raining, and the woman on the desk of a hotel that closed years ago says you're late. Whoever you say you are becomes the story: describe somewhere, and the hotel grows a door to it, paints what is behind it, and keeps it for your next visit. Before dawn everybody gathers and you argue the night's question aloud.

## How it works

| Part | Where | What it does |
| --- | --- | --- |
| The facts | `shared/world.js` | Doors, objects, who is where, who has heard what. Characters can say anything, but only this changes what is true. |
| The people | `server/cast.js` | Ten residents. Personas, no scripts. |
| The cards | `server/decks.js` | Every night is dealt an occasion, a twist, a tone, an object, two strange places, rare furniture and a way for Maureen to greet you. A deck is used up before any card repeats. |
| The views | `public/art/v`, `server/views.js` | A painting for every strange place, and a sentence on what is in it so the residents know. |
| The server | `server/api.js` | Writes personas, sets up nights, decides consequences, writes diaries at dawn. Holds the OpenAI key. |
| The hotel | `src/hotel.js`, `src/props.js` | Builds a different winding corridor every night, and grows rooms from what you say. |
| The game | `src/game.js`, `src/call.js` | Walking, talking, dawn, the postcard. |
| What happens to you | `src/life.js` | Phone calls, knocks at the door, incidents, wandering residents, the last word. |
| Outside | `src/street.js` | The seafront where nights begin and end. |
| Sound | `src/sound.js`, `src/score.js` | Effects, weather, and a piano that writes each night its own tune. Nothing is recorded. |

Fish Live 3 listens and speaks, straight from the browser with a pass that lasts a minute, and Claude writes what each resident says (`src/fishlive.js`, `server/trial.js`). OpenAI still sets up nights, decides consequences and paints.

Adding `?voices=gpt` to the address plays the game on the first pair of voices, `gpt-live-1.1`, pinned on purpose. Do not move it to 1.2 without listening to it first.

## Run it

```bash
npm install
```

```bash
OPENAI_API_KEY=your-key FISH_API_KEY=your-scoped-key ANTHROPIC_API_KEY=your-key TRIAL_QUICK_MODEL=a-claude-model npm run dev
```

The local password is `marlin`.

## Host it on Netlify

Set these in the site's environment variables:

- `OPENAI_API_KEY`: mark it as secret
- `FISH_API_KEY`: mark it as secret. It must be a Scoped key with `tokens:mint` and `realtime:write`.
- `ANTHROPIC_API_KEY`: mark it as secret
- `TRIAL_QUICK_MODEL`: the Claude model that writes the residents' lines. `TRIAL_CLEVER_MODEL` is only for the trial page.
- `INVITE_CODE`: the password visitors type. Make it hard to guess.
- `DAILY_BUDGET_USD`: optional, 15 by default. It is a cautious estimate that stops new calls, so also set a limit in each provider's billing settings.
- `VISITOR_BUDGET_USD`: optional, no limit by default. The most any one visitor can use in a day; set it before sharing the link widely. A typical night costs about 60 to 70 cents, at most about $1.30. New nights stop a little before either limit, so a night already under way can still have its ending.

A link ending `?key=PASSWORD` fills the password in.

## Check it

`npm test` runs the rules. `node tools/forty.mjs 40` plays forty nights with a simulated visitor, using real credit. `node tools/probe.mjs` measures how quickly Maureen stops when interrupted. `node tools/lastword.mjs court` argues a whole last word with real voices.

To add a strange place, add it to the end of the `place` deck, then run `node tools/vistas.mjs`, `python3 tools/prep-art.py` and `node tools/describe.mjs`.
