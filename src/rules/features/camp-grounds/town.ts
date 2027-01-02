import { far } from '../../numbers';
import { FRONT, type Camp, type OnStage } from './stage';

/** How long the drums call before the sleepers hear them, in milliseconds, and how many hits a drum takes. */
const DRUM = { calls: 14_000, hits: 4 } as const;

export const town: Camp = {
  idea: 'A whole town. Choose your way, rest at the fires, and keep something for the chief.',
  name: 'Kettle Cliff, the town of the imps', people: 'Three or four', size: 'large', group: 4, level: 10, kind: 'deadly',
  line: 'A whole town on a cliff. The front stairs lead to the market, and the jetty at the right goes over the bay to the net lofts. Between them burns a quiet fire where you can rest. Above the market lies the lane where they sleep, and above the lofts the yard with their drums: once the drums call, break them before the lane wakes. Then a gate opens straight back down to the fire, and only the great stairs are left.',
  gives: { violet_silk: 1, blue_silk: 4, golden_acorn: 2, gem_seed: 2 }, rare: true, bonus: 'The market and the net lofts have a chest each',
  build(s: OnStage) {
    // ---- the foot of the cliff, with both ways in sight ----
    s.put('totem', -23.8, -39.4, FRONT); s.put('totem', -16.2, -39.4, FRONT); for (const r of [-26.4, -13.8]) s.put('cliffcloth', r, r < -20 ? -38 : -37.4, FRONT); s.put('netrack', -13.4, -48.6, FRONT); s.put('boat', -8.6, -50.4, FRONT + 0.3); s.put('pierlamp', -11.4, -43.2, FRONT); s.put('crates', -25, -46.4, FRONT);
    // ---- the gate over the front stairs ----
    s.palisade([-33, -27.4], [-28, -30], [-21.8, -31]); s.palisade([-18.2, -31], [-12.6, -28.8]); s.put('gatearch', -20, -31, FRONT); s.put('lookout', -15.4, -23.6, FRONT);
    const gate = s.squad([['imp', 'elite', -20.4, -27.4], ['imp', 'scrapper', -22.6, -27], ['imp', 'scrapper', -17.8, -26.8]], { near: 6 });
    // ---- the market ----
    s.put('fishstall', -30.6, -20.6, FRONT - 0.2); s.put('fishstall', -25, -16.6, FRONT); s.put('cookpot', -19, -18.4, FRONT); s.put('crates', -32.4, -24.4, FRONT); s.put('crates', -28, -28, FRONT + 0.4); s.put('fishbarrel', -27.6, -17.6, FRONT); s.put('hutpatched', -33.4, -16.6, FRONT - 0.2); s.put('bunting', -22.6, -27.6, FRONT); s.put('bunting', -29, -22.8, FRONT + 0.2); s.put('logseat', -18.6, -21, FRONT);
    const market = s.squad([['imp', 'elite', -26, -22.6], ['imp', 'veteran', -21.4, -22], ['imp', 'scrapper', -28.4, -23.8], ['netter', 'veteran', -23.6, -19.4]], { near: 6 });
    s.chest(-30, -18, { near: 8, gives: { blue_silk: 1, golden_acorn: 1 } });
    // ---- the jetty and the net lofts ----
    s.put('fishbarrel', 19, -37.2, FRONT); s.put('fishstall', 15.6, -29.4, FRONT); s.put('pierlamp', 6, -43.6, FRONT); s.put('pierlamp', 19.4, -30.6, FRONT); s.put('boat', 22, -33.2, FRONT + 0.9); s.put('crates', 18.8, -32.2, FRONT);
    const jetty = s.squad([['netter', 'veteran', 15.4, -32.6], ['imp', 'scrapper', 13, -34.6], ['imp', 'scrapper', 17, -35.2]], { near: 6 });
    s.put('netrack', 31, -16, FRONT); s.put('netrack', 26.6, -14.4, FRONT + 0.1); s.put('netrack', 18.6, -26, FRONT); s.put('smokehut', 21, -14, FRONT); s.put('fishstall', 29.4, -11.4, FRONT); s.put('crates', 20.4, -10.6, FRONT); s.put('hut', 32.6, -25, FRONT + 0.2); s.put('fishbarrel', 29, -26, FRONT); s.put('logseat', 28.8, -22.6, FRONT); s.put('bunting', 30.6, -28.4, FRONT);
    const lofts = s.squad([['netter', 'veteran', 27.6, -19.6], ['imp', 'elite', 24, -22], ['netter', 'scrapper', 21, -18.6]], { near: 6.5 });
    s.chest(31.6, -19.4, { near: 8, gives: { blue_silk: 1, golden_acorn: 1 } });
    // ---- the quiet square between them ----
    s.palisade([-10, -12.8], [-10, -10.4]); s.palisade([-10, -6.4], [-10, -0.8]); s.palisade([10, -12.8], [10, -10.4]); s.palisade([10, -6.4], [10, -0.8]);
    s.put('logseat', -2.6, -8, FRONT + 1); s.put('logseat', 2.6, -8, FRONT + 1); s.put('hutthistle', -5.8, -2.2, FRONT - 0.2); s.put('laundry', 3.4, 1.2, FRONT); s.put('bunting', 0, -13, FRONT); s.put('crates', 7, -13.8, FRONT); s.put('bedroll', 5.4, -5.4, FRONT + 0.1); s.put('bedroll', -5.2, -5.6, FRONT - 0.1); s.put('hut', 7, 0.4, FRONT + 0.2); s.put('fishbarrel', 2.8, -11.2, FRONT); s.put('netrack', -6.4, -12.6, FRONT); s.put('boat', -2, -15.4, FRONT);
    // ---- the drum yard ----
    const yard = [[18.8, 10.6], [29.4, 11]] as const, drums = yard.map(([r, u]) => s.put('drum', r, u, FRONT + r * 0.01));
    s.put('warrug', 24, 7, FRONT); s.put('rack', 16.8, 5.4, FRONT + 0.3); s.put('rack', 31, 5.2, FRONT - 0.3); s.put('banner', 19.4, 13.6); s.put('banner', 28.4, 13.8); s.put('totem', 13.8, 9.6, FRONT); s.put('fire', 24, 12.6); s.put('hutpatched', 33, 10, FRONT + 0.2); s.put('crates', 16.4, 12.6, FRONT); s.put('logseat', 21.4, 14, FRONT); s.put('logseat', 26.4, 14.2, FRONT); s.palisade([15.4, 1.4], [18.6, 0.6], [21, 0]); s.palisade([27.4, 0], [30, 0.4], [33.4, 2]);
    const drummers = s.squad([['imp', 'elite', 24, 8], ['imp', 'veteran', 20.4, 6.4], ['imp', 'veteran', 27.6, 6.6], ['imp', 'scrapper', 22, 11]], { near: 6.5 });
    // ---- the lane where they sleep ----
    s.put('hut', -31, 12, FRONT - 0.1); s.put('hutpatched', -25, 13.2, FRONT); s.put('hutthistle', -19, 12, FRONT + 0.1); s.put('hut', -15, 7, FRONT + 0.3); s.put('laundry', -28, 15.4, FRONT); s.put('bunting', -23, 4, FRONT); s.put('fire', -25, 8.6); s.put('crates', -32.6, 5, FRONT); s.put('laundry', -16.4, 14, FRONT); s.put('logseat', -26.8, 7, FRONT + 0.4); s.put('cookpot', -13, 11, FRONT);
    const places = [['imp', 'veteran', -28.6, 8.4], ['imp', 'scrapper', -27, 11], ['netter', 'veteran', -21.6, 9.6], ['imp', 'elite', -19.4, 6.8], ['imp', 'scrapper', -23.6, 5.8]] as const;
    for (const [, , r, u] of places) s.put('bedroll', r, u, FRONT);
    const sleepers = s.squad(places, { sleeps: true });
    // ---- the fire of the guard, between them, and the great stairs ----
    s.put('gatearch', 0, 5.8, FRONT); s.palisade([-7, 5.6], [-1.6, 5.8]); s.palisade([1.6, 5.8], [7, 5.6]);
    const shortcut = s.gate([-1.2, 5.8], [1.2, 5.8]);
    for (const r of [-4.6, 4.6]) { s.put('cliffcloth', r, 11.9, FRONT); s.put('totem', r * 1.6, 11.9, FRONT); }
    // ---- the hall ----
    s.put('chieftent', -5.4, 39, FRONT - 0.1); s.put('chieftent', 5.4, 39, FRONT + 0.1); s.put('throne', 0, 37.6, FRONT); s.put('warrug', 0, 29.6, FRONT); s.put('loot', -9, 35, FRONT); s.put('loot', 9, 35, FRONT); s.put('loot', 2.6, 39.6, FRONT); s.put('drum', -8.6, 32.2, FRONT + 0.3); s.put('drum', 8.6, 32.2, FRONT - 0.3); s.put('totem', -2.8, 38.4, FRONT); s.put('totem', 2.8, 38.4, FRONT); s.put('gatearch', 0, 21, FRONT); s.palisade([-7, 22.4], [-1.8, 21]); s.palisade([1.8, 21], [7, 22.4]);
    for (const r of [-6, 6]) { s.put('fire', r * 0.7, 25.2); s.put('banner', r * 0.75, 34.6); } const huts = [s.put('hut', -9.8, 28.6, FRONT - 0.3), s.put('hutpatched', 9.8, 28.6, FRONT + 0.3)];
    const chief = s.squad([['imp', 'champion', 0, 33], ['netter', 'veteran', -4, 31.4], ['imp', 'elite', 4, 31.4]], { near: 7 });

    s.rest(0, -8, [gate, market], 'The square is quiet now. Rest at the fire.');
    s.rest(0, 9.6, [drummers, sleepers], 'The way back down is open. Rest before the great stairs.');
    s.says = 'Two ways lead in: the front stairs, or the jetty at the right.';
    const most = chief.foes[0]?.hp ?? 0;
    let called: number | null = null, heard = false, last = false, guarded = false, beaten = false;
    // Whoever comes by the front stairs may never see the jetty, so only the chief and the last of the town guard this chest.
    const hall = [chief], guards = () => hall.reduce((n, q) => n + q.left, last && hall.length < 3 ? 1 : 0);
    s.lastChest(2.6, 35, false, () => ({ left: guards(), near: 9, says: 'The chief and the last of the town still guard this chest.' }));
    const whole = drums.map((drum, n) => { const one = { up: true }; let hits = 0; const off = s.target(drum, 0.9, () => { if (++hits < DRUM.hits) return; off(); one.up = false; s.change(drum, 'hutdown'); s.news({ t: 'sound', what: 'break' }); s.news({ t: 'burst', x: drum.x, z: drum.z, radius: 1.2 + n * 0.1 }); }); return one; });
    s.each(() => {
      if (drummers.fights && called === null && sleepers.sleeps) { called = s.now; s.says = 'They drum for help! Break the two drums, or everybody wakes.'; s.news({ t: 'sound', what: 'horn' }); }
      if (called !== null && !heard) {
        if (whole.every(d => !d.up) || !drummers.left) { heard = true; s.says = 'The drums are silent. The others sleep on.'; }
        else if (s.now - called > DRUM.calls * s.slower) { heard = true; s.says = 'The drums have woken the lane!'; s.send(sleepers); }
      }
      // Whoever sleeps wakes from a blow, or from a fight right beside them.
      if (sleepers.sleeps) for (const one of sleepers.foes) if (one.rests && (one.hitBy.size || sleepers.foes.some(o => o !== one && !o.rests && o.hp > 0 && far(o, one) < 3.6))) s.wake(sleepers, [one]);
      if (!shortcut.open && !drummers.left && !sleepers.left) shortcut.fall();
      // Each of his waves waits until most of the one before has fallen. All at once, up to ten stood around him. His net thrower is no Elite: with one, good groups of four won about 40% of the fights, with a Veteran about 75%.
      const [boss] = chief.foes;
      if (!last && boss && chief.fights && (boss.hp <= 0 || (boss.hp < most * 0.55 && chief.left < 3))) {
        last = true; s.says = 'The chief calls the last of the town!'; s.news({ t: 'sound', what: 'horn' });
        s.later(900, () => { for (const [n, side] of [-1, 1].entries()) { s.news({ t: 'burst', x: huts[n]!.x, z: huts[n]!.z, radius: 1.6 }); const more = s.squad([['imp', 'veteran', side * 7.6, 27.4], ['netter', 'veteran', side * 7.4, 25.4]], { near: 40 }); hall.push(more); s.send(more); } });
      }
      if (last && !guarded && hall.length > 2 && boss && boss.hp > 0 && boss.hp < most * 0.25 && guards() < 3) { guarded = true; s.come([['imp', 'veteran', -4.6, 35.4], ['imp', 'veteran', 4.6, 35.4], ['netter', 'elite', 0, 27]], 'Its own guard comes out of the tents!', squad => hall.push(squad)); }
      if (!beaten && boss && boss.hp <= 0 && !guards()) { beaten = true; s.says = 'The chief is beaten. Open the chest.'; }
    });
    void jetty; void lofts;
  },
};
