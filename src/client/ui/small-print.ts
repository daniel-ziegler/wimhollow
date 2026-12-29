// The privacy text and the credits of the alpha, opened from the front screen (front.ts). The full licenses are in public/licenses.txt.
// The privacy text has to be true. Whoever makes the game send or keep something new changes it here, in the same pull request.
const MAIL = '<a href="mailto:wimhollow@gmail.com">wimhollow@gmail.com</a>';

export const PRIVACY = `
<p><b>The short version:</b> your game stays on your computer. There is no account and there are no ads. We only record how you play if you tick the box for it.</p>
<p><b>Your saved games.</b> Your worlds, your character’s look and your settings are kept by your browser on your own computer. We don’t get a copy. To remove a game, delete it under “Load game”. To remove everything, clear this site’s data in your browser, which deletes your saved games for good.</p>
<p><b>Opening the game.</b> Your browser downloads the game from our host, Cloudflare. As with any website, Cloudflare sees your internet address, your kind of browser and which files you asked for. Records of these visits that we can look at are deleted after 7 days at most.</p>
<p><b>Bug reports.</b> A report is only sent when you press Send. It holds the words you typed, where you were on the map, the game’s version, and the date and time. It doesn’t hold your name, a picture, or anything about your browser or device, so please don’t type personal details into it. Our server looks at your internet address for a short time, to stop floods of reports, and doesn’t store it with the report. Only the team can read reports. We use them to fix the game and keep the newest 5,000.</p>
<p><b>Recorded play sessions.</b> If you tick “I consent to my play session being recorded”, the game sends us how smoothly it runs, your kind of browser and graphics chip, the game’s version, and what happens in play: where you go, what you fight, build, craft and solve, and where you stop. It doesn’t record your screen, your voice, your name or anything you type. It is kept under a random number that your browser makes. Our server looks at your internet address for a short time, to stop floods, and doesn’t store it with the recording. The game plays just the same without the tick. You can change your mind at any time in the menu (Escape), under “Record my play”: turning it off stops the recording and deletes what we have from you. Everything else is deleted after 90 days. Only the team sees it, to improve the game. We never sell it or use it for ads.</p>
<p><b>Questions, or want a report deleted?</b> Write to ${MAIL}. Reports carry no name, so tell us roughly when you sent it and what it said.</p>`;

export const CREDITS = `
<p><b>Made by</b> Becca and Toby Z</p>
<p><b>Made with help from</b> Claude, an AI by Anthropic</p>
<p><b>Music.</b> Written for Wimhollow and played with the MuseScore_General instruments by S. Christian Collins, based on Fluid R3 by Frank Wen and Fluid R3 Mono by Michael Cowgill.</p>
<p><b>Sword swings.</b> Three are based on KayKit Character Animations by Kay Lousberg.</p>
<p><b>Letters.</b> Fredoka, © 2016 The Fredoka Project Authors. Nunito, © 2014 The Nunito Project Authors. Both are used under the SIL Open Font License 1.1.</p>
<p><b>3D drawing.</b> three.js, © 2010-2026 three.js authors, used under the MIT License.</p>
<p><a href="/licenses.txt" target="_blank" rel="noopener">Read the full licenses</a></p>`;
