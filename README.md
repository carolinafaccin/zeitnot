# Zeitnot

A chess clock for the phone. It runs in the browser, installs on the home screen and works offline. *Zeitnot* is the chess word, borrowed from German, for being short of time.

## How to use it

Put the phone beside the board. Each half of the screen belongs to one player, and the top half is turned around to face the opponent. Black taps their half to start White's clock; after that, each player taps their own half to end their move. The lit half is the one whose clock is running.

- The button in the middle pauses and resumes. While paused, you can reset the clock or choose another time.
- The last 20 seconds show tenths, and the half turns orange in the last 10.
- Leaving the app, locking the phone or taking a call pauses the game, and it is still there when you come back.
- The screen stays on for as long as the app is open. If the phone refuses, as it may in a power-saving mode, the settings say so.
- Held sideways, the two clocks sit side by side, facing the same way.

## Time controls

There are twelve presets, from 1 + 0 to 90 + 30, and a custom one with a different time for each player if needed. The bonus per move can work in three ways:

| Type | Shown as | What it does |
| --- | --- | --- |
| Increment (Fischer) | `5 + 3` | Adds the bonus after every move |
| Bronstein | `5 b 3` | Gives back the time used on the move, up to the bonus |
| Delay (US) | `5 d 3` | Waits for the bonus to pass before the clock runs down |

## Install on a phone

Open the published address, then choose *Add to Home Screen* in the Share menu (iPhone, Safari) or *Install app* in the browser menu (Android, Chrome).

## Privacy

Everything stays on the device. There are no accounts, cookies, analytics or requests to other services.

## Run

It needs Node 22 or later to run the tests and [Wrangler](https://developers.cloudflare.com/workers/wrangler/) to serve the site. There are no dependencies and no build step.

```
npm test         # clock rules and file checks
npm run dev      # http://localhost:8788
npm run stamp    # after changing anything in public/: updates the list in sw.js
npm run deploy   # publishes public/ to Cloudflare Workers
```

Every push to `main` also publishes the site, through Cloudflare Workers Builds.

## Layout

| Path | What it is |
| --- | --- |
| `public/js/clock.js` | The rules of the clock, with no screen and no timers |
| `public/js/format.js` | Times and time controls as text |
| `public/js/feedback.js` | Sound, vibration and keeping the screen on |
| `public/js/main.js` | The screen |
| `public/sw.js` | Offline support and updates: stores a release whole, or not at all |
| `public/js/updates.js` | When to move to a new version |
| `scripts/stamp.mjs` | Lists the published files in `sw.js` |
| `scripts/icons.mjs` | Draws the icons |

## Limits

- One time period per game: there is no extra time after move 40.
- The increment is added after each move, not before the first one.
- iPhones have no vibration in web apps, and the sounds follow the silent switch.

## License

GPL-3.0. See `LICENSE`, and `ACKNOWLEDGMENTS.md` for authorship and tools.
