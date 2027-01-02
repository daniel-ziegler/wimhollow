// Lines of the lists for trying (one-list.ts) that nobody has to answer right now, because no task waits for it.
// They leave "Next" and the number in the bar, still stand in the list below "Everything else", and their links and comments work as always.
// The single sounds (sound-…) wait until a direction for them is chosen. Whoever makes the next ones counts up their round. Brightbeard (knightshift) waits for the round with new hair, and the cursor was chosen on another page.
// Shadow's slash and the elements on enemies' bodies wait until the new looks of Fire, Shadow and Radiance are picked.
// Each stands here with its round, so whatever changes later asks again by itself. Take a line out to ask again without a change. What was answered gets `old: true` in its own file instead.
const QUIET = new Set(`
new-sounds 2, three-spells 2, three-collectors 0, staff-throws 0, your-group 3, radiance-circles 7, tollstorm-fierce 4, harder 2, mantis-chase 7, whirl-throw 2, wand-risky 2, shift-stops 0,
rare-prismhorn 3, rare-barkguard 2, stone-power 0, rare-barkguard-alone 0, rare-group-huffball 3, rare-group-prismhorn 3, rare-group-barkguard 0, land-foes 0, land-night 0, gap-lurk 3, gap-bell 3,
camp-ring 4, camp-supper 4, camp-pier 4, camp-beds 4, camp-shields 4, camp-lamps 6, camp-harbour 6, camp-town 6,
top-level 0, ghost-cook 0, exquisite 0, land-rain 0, land-cuts 2, hold-to-plant 0, find-card 0, cave 0, moon-crepes 2, star-pie 2, pan-whirl 0, picnic-smell 0, world-quiet 0, world-harbour 0, world-terraces 0, world-court 0, high-mountain 0, last-maps 2,
screen-empty 0, screen-tutorial 0, screen-whole 0, screen-frozen 0, screen-patch 2, screen-new 0, screen-drag 0, screen-chest 0, screen-cooking 0, screen-map 0, screen-ondalo 0, screen-burlwick 0, screen-outfits 0, screen-tooltip 0, screen-tools 0,
tonight-barracks 0, tonight-larder 0, tonight-terraces 0,
knightshift 9, cursor 2, sound-moonwood_lantern 3,
shadow-slash 0, element-bodies 0,
sound-moonsliver 2, sound-beaten 2, sound-imp 2, sound-hurt 2, sound-dash 0, sound-thorn_sword 0, sound-silver_shield 0, sound-edelweiss_spear 0, sound-storm_staff 0, sound-nightglass_daggers 0, sound-fire 0, sound-lightning 0, sound-life 0, sound-wind 0, sound-shadow 0, sound-radiance 0, sound-shift 0, sound-healed 0, sound-frostfang 0, sound-nightglass_halberd 0, sound-bellringer 0, sound-nightglass_shield 0, sound-ramhorn_bow 0, sound-emberwood_crossbow 0, sound-emberwood_greatbow 0, sound-moonwood_lantern 2, sound-cloud_staff 0, sound-bloom_staff 0, sound-greatsword 0, sound-acorn_maul 0, sound-harvest_sickle 0, sound-acorn_shield 0, sound-willow_bow 0
`.split(',').map(s => s.trim()));

/** Small things that hardly need anybody's taste. They count as fine until somebody says otherwise, and the list names them in one line at its end. */
export const FINE: readonly string[] = ['screen-sizes 0', 'screen-dividers 0', 'screen-goals 0', 'cursor 2', 'three-backpacks 3', 'bolt-elements 6'];

/** quiet: nobody has to answer it, which is not the same as answered. */
export const asked = <F extends { readonly id: string; readonly round?: number }>(lines: readonly F[]): readonly (F & { readonly old?: true; readonly quiet?: true })[] => lines.map(f => (QUIET.has(`${f.id} ${f.round ?? 0}`) || FINE.includes(`${f.id} ${f.round ?? 0}`) ? { ...f, old: true, quiet: true } : f));
