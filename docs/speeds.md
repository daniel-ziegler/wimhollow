# How smoothly the game runs for everyone

While someone plays in a shared world, their browser measures how smoothly the game runs and tells the server about once a minute, and once more when they leave. It asks for nothing and shows nothing. Use it to see what an optimization did on people's own devices, and where in the world it is still slow.

## Reading it

- **In words, to copy:** open `/api/speed` at the address people play at, in a browser that has entered the family code. With `?dev`, **Everyone's frame rates** in the test tools shows the same with a button to copy it.
- **Every report:** `/api/speed?all` downloads them, one JSON object on each line. What is in one is at `SpeedReport` in `rules/speeds.ts`.

For each person and device it says: the graphics chip, browser and screen, how many points are drawn, the average frame rate, the rate for each version of the game, the slowest places, and the slowest pictures with where they happened and what was going on. If `code` is close to a slow picture's whole time, the game's own code held it up. If it is small, it was the graphics chip, the browser, or something else on that device.

Each address has its own: the prototype's say nothing about the live game. Never commit them, because this repository is public, and they have people's names in them.

## How it works

- `client/speed-watch.ts` counts pictures by how long they took, in all and for each square of 16 tiles, and keeps the 6 slowest of each minute. Counting takes far less than a tenth of a millisecond a picture. The graphics chip is timed for one second in fifteen, where the browser allows it. After any error it stops until the page is loaded again.
- Loading, a hidden page, an open bag, the screen for your look and breaks over 10 seconds don't count. `/?alone` and pages made for trying send nothing.
- A picture's time is only known when the next one begins, so its place, code time and everything else are remembered from the picture before.
- `SpeedHost` keeps the reports in a Durable Object of its own (`server/speed-save.ts`), away from every world, so a reset doesn't touch them. Above 8 million letters, well over a hundred hours of play, the oldest go.
