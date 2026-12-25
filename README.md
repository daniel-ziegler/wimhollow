# Wimhollow

A cozy isometric 3D world that a family explores and builds together, in the browser.

This is the foundation: open the page, enter your name, and walk around the same small valley as everyone else, on a phone or a computer. You can place lanterns, flowers and crates, and they stay when everyone leaves. The look, the valley and the things in it are placeholders.

## Run it on your computer

You need [Node.js](https://nodejs.org) 22 or later.

```
npm install
npm run dev
```

Open http://localhost:8787. The family code is `local-test-code`. Open a second window to be two people. A phone on the same Wi-Fi can join at `http://<your computer's address>:8787`. Your local world is separate from the real one. To start it over, delete the `.wrangler` folder.

`npm run check` runs every check, including one that starts the real server, crashes it and makes sure the world survived.

## More

- [Putting it online, the family code, costs and backups](docs/deploy.md)
- [How the code is laid out, and rules for changing it](CLAUDE.md)
