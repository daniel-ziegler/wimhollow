Ruins concept art: twelve ruins in different building styles, each with a tablet to click.
This belongs in a folder named concept/ inside a checkout of daniel-ziegler/wimhollow (made at commit ac9b27b), because it draws with the game's own client code.
ruins.js and ruins2.js build six ruins each, riddles.js has the texts, kit.js has the stone, arch, moss and ivy tools and the ones that break things (broke, drop, worn, lean, crack), world.js the meadow, faces.js the tablets up close, main.js walking and clicking.
Setup: npm ci; npm i --no-save @fontsource/limelight @fontsource/almendra @fontsource/cinzel @fontsource/elsie @fontsource/berkshire-swash @fontsource/grenze-gotisch @fontsource/griffy @fontsource/shippori-mincho
Build: npx vite build -c concept/vite.config.mjs  (writes concept/dist/index.html)
Pictures: node concept/shot.cjs OUT 1280 720 2 stone,deco:o all   (":o" opens the tablet, "all" hides the buttons)
Click test: node concept/click.cjs mouse (or touch), then ids if only some
