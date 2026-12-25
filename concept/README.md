Ruins concept art: six ruins in different building styles, each with a tablet to click.
This belongs in a folder named concept/ inside a checkout of daniel-ziegler/wimhollow (made at commit ac9b27b), because it draws with the game's own client code.
ruins.js builds the six ruins, kit.js has the stone, arch, moss and ivy tools, world.js the meadow, faces.js the tablets up close, main.js walking and clicking.
Setup: npm ci; npm i --no-save @fontsource/limelight @fontsource/almendra @fontsource/cinzel @fontsource/elsie
Build: npx vite build -c concept/vite.config.mjs  (writes concept/dist/index.html)
Pictures: node concept/shot.cjs OUT 1280 720 2 stone,deco:o all   (":o" opens the tablet, "all" hides the buttons)
Click test: node concept/click.cjs
