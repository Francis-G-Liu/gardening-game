# gardening-game-v2

[![make.fun · best-gardening-game-20261201-2200](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/Francis-G-Liu/gardening-game/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/Francis-G-Liu/gardening-game/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)

**Thistledown Acres** is a complete four-season gardening game for the browser. Tend twenty-four beds through a 40-day year: plant ten original crops (Ember Radish, Honey Carrot, Sweet Pea, Ember Tomato, Thistledown Berry, Golden Corn, Sunspire, Moon Pumpkin, Snow Kale and the glowing Starfruit), each on its own payoff schedule with traits that change how you tend it — thirsty crops drink the soil dry faster, hardy ones shrug off frost, and the berry bush fruits again after every picking. Soil moisture and fertility carry between days, pests spread if you let them, weather is forecast a day ahead, and the market drifts every morning while craving one crop each season. Fill village orders to build a reputation that raises every price and unlocks the starfruit seed; spend the coins on compost, spray, a bigger can, a sprinkler, a scarecrow, and clearing the two rough rows. All art is code-drawn on canvas and all sound is synthesised with WebAudio; the game makes no network requests.

## Run it

```sh
node serve.ts
# then open http://localhost:8080 in a desktop browser
```

Controls: click a bed to use your tool there, or move with WASD/arrows and press Space. Keys 1–6 pick the tool (plant, water, feed, spray, harvest, clear), Q/E changes the seed packet, B buys seed (Shift for five), X sells the basket, V opens the village shop, N ends the day, P pauses, H shows help, M mutes. Meet all four yearly goals — earn 1000 coins, complete 6 village orders, harvest a Starfruit, and garden into Winter — to finish the year as Master Gardener of Thistledown.

## Layout

- `game/` — the playable game: `index.html`, `style.css`, and `src/` modules split by job (crop catalogue, weather, state and rules, economy, effects, renderer, panels, input, audio, screenshot scenes, boot).
- `main.ts` — the make.fun hand-in program; copies `game/` and `screenshots/` to the output directory and writes `dossier.json`.
- `serve.ts` — a tiny static server for local play.
- `shots.json` — the screenshot scenes (`?shot=cover|harvest|market|winter`) that stage real game states for the camera.
