# FlyTime

**Offline** flight time and block time calculator, built for ultra-fast entry on
iPhone (installable PWA, zero dependencies).

- **Flight time** = Landing − Take off · **Block time** = Off − Start
- `HHMM` entry on a keypad: 16 taps for the four times, with auto-advance between fields
- Results in `h:mm` and in decimal tenths of an hour (logbook convention)
- Handles the midnight rollover; works in airplane mode once installed

## Install on iPhone

1. Open <https://ptrac.github.io/flytime/> in Safari
2. Share → "Add to Home Screen"
3. **Launch the app once while still online** — the installed app keeps its own
   cache, separate from Safari; an "available offline" confirmation tells you it's ready
4. From then on it works fully offline, airplane mode included

## Development

No dependencies. Node ≥ 18 for the tests.

```bash
node --test                       # unit tests for the time-math module
node tools/gen-icons.mjs          # regenerate the PNG icons
python3 -m http.server -d . 8000  # local preview
```

Deployment: GitHub Pages serves the `main` branch (root). Merging into `main`
publishes the app; bump `CACHE` in `sw.js` on every release to invalidate the
clients' offline cache.

See [docs/plan.md](docs/plan.md) for the product plan (in French).
