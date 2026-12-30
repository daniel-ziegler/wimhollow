// What is alive with a spirit fades from the first blow on, and if people are too slow, it is gone and stands somewhere else. Only the rare trees do so now (features/chopping.ts). A rock could too: it needs how long it takes, and a place to go to.
// Tobias's rule: with just the right tool only nearly perfect play wins, and only much better gear forgives mistakes. So a perfect blow pushes the light back, and nothing else does. Nine perfect blows in ten win with the right tool in about nine tries of ten, and three in four hardly ever.
// share: untouched, it is gone after this share of the time that someone needs with some practice and just the right tool. So it stays fair when blows or trees change. holds: how much time a perfect blow gives back, in milliseconds.
// apart: the next one grows at least so many tiles away, or this many if there is no room, and on small land. So waiting beside the old place never pays off. grace: a blow may reach the server so much later, in milliseconds.
export const FLEETING = { share: 0.36, holds: 750, apart: [60, 30, 12], small: 7, grace: 300 } as const;
/** How long it stays if nobody holds it back, in milliseconds. needs: how long someone with some practice needs for all of it. */
export const lastsFor = (needs: number) => Math.round(needs * FLEETING.share);
/** When it seems to have begun, after a perfect blow. It never gets more time than it had at first. */
export const heldBack = (began: number, now: number) => Math.min(now, began + FLEETING.holds);
