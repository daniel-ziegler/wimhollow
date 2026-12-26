# Wimhollow

A cozy isometric 3D world that a family explores and builds together, in the browser.

This is the foundation: open the page, enter your name, and walk around the same forest as everyone else, on a phone or a computer. You can fell trees, solve the first puzzle, fight thistle imps and fill a bag, and the world stays as you left it. It is an early version, and more is added all the time.

## Run it on your computer

You need [Node.js](https://nodejs.org) 22 or later.

```
npm install
npm run dev
```

Open http://localhost:8787. The family code is `local-test-code`. Open a second window to be two people. A phone on the same Wi-Fi can join at `http://<your computer's address>:8787`. Your local world is separate from the real one. To start it over, delete the `.wrangler` folder.

`npm run check` takes a few seconds: the types, the build, and the save tests if you changed how worlds are saved. `npm test` runs every test, including one that starts the real server, crashes it and makes sure the world survived.

## More

- [Putting it online, the family code, costs and backups](docs/deploy.md)
- [How the code is laid out, and rules for changing it](CLAUDE.md), with more about each part in [docs/guide](docs/guide)
