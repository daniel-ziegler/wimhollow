// What is alive with a spirit fades from the first blow on, and if people are too slow, it is gone and stands somewhere else. Only the rare trees do so now (features/chopping.ts). A rock could too: it needs how long it takes, and a place to go to.
// share, adds: it lasts so many times as long as someone needs with some practice and just the right tool, and some milliseconds more, for getting started. So it stays fair when blows or trees change.
// gentler: each time it got away, it lasts longer by this share of the first time, up to `most` times. far: how many tiles away it goes. closer: each time that it got away, this many times as far. grace: a blow may reach the server so much later, in milliseconds.
export const FLEETING = { share: 1.6, adds: 2500, gentler: 0.3, most: 4, far: [22, 42], closer: 0.8, least: 12, grace: 300 } as const;
const times = (fled: number) => Math.min(FLEETING.most, Math.max(0, fled || 0));
/** How long it stays from the first blow, in milliseconds. needs: how long such a person needs for all of it. fled: how often it got away since someone last had it. */
export const lastsFor = (needs: number, fled: number) => Math.round((needs * FLEETING.share + FLEETING.adds) * (1 + FLEETING.gentler * times(fled)));
/** How many tiles away it goes, at least and at most. */
export function farFor(fled: number): readonly [least: number, most: number] { const k = FLEETING.closer ** times(fled), [a, b] = FLEETING.far; return [Math.max(FLEETING.least, a * k), Math.max(FLEETING.least * 1.7, b * k)]; }
