# You're Late

A first-person game you play by talking. It is two in the morning, it is raining, and the woman on the desk of a hotel that closed years ago says you're late. Whoever you say you are becomes the story.

## How it works

| Part | Where | What it does |
| --- | --- | --- |
| The facts | `shared/world.js` | Doors, objects, who is where, who has heard what. Characters can say anything, but only this changes what is true. |
| The people | `server/cast.js` | Six personas. No scripts. |
| The cards | `server/decks.js` | Every night is dealt an occasion, a twist, a tone and an object. A deck is used up before any card repeats. |
| The server | `server/api.js` | Writes personas, sets up nights, decides consequences, writes diaries at dawn. Holds the OpenAI key. |
| The hotel | `src/hotel.js`, `src/props.js` | Builds a different winding corridor every night, and grows rooms from what you say. |
| The game | `src/game.js`, `src/call.js` | Walking, talking, dawn. |

Live voices use `gpt-live-1.1`, pinned on purpose. Do not move it to 1.2 without listening to it first.

## Run it

```bash
npm install
```

```bash
OPENAI_API_KEY=your-key npm run dev
```

The local password is `marlin`.

## Host it on Netlify

Set these in the site's environment variables:

- `OPENAI_API_KEY`: mark it as secret
- `INVITE_CODE`: the password visitors type. Make it hard to guess.
- `DAILY_BUDGET_USD`: optional, 15 by default. It is a cautious estimate that stops new calls, so also set a limit in OpenAI's billing settings.

A link ending `?key=PASSWORD` fills the password in.

## Check it

`npm test` runs the rules. `node tools/forty.mjs 40` plays forty nights with a simulated visitor, using real credit. `node tools/probe.mjs` measures how quickly Maureen stops when interrupted.
