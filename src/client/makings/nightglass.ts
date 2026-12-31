// The color of everything made of nightglass, in one place: the weapons, the pickaxe and axe, the rock, the trails and what flies off a hit.
// It is a neutral midnight black with only a hint of violet, because it carries any element and has none of its own. More violet, and it looks like Shadow.

/** From the shade of the glass to the light that its edge catches. main: most of a blade, and facet: a face that is turned to the light. */
export const NIGHTGLASS = { DEEP: 0x1c2140, GLASS: 0x30385a, FACET: 0x424c72, EDGE: 0xcbd6ee, /** Grips and frames. */ GRIP: 0x35323c, /** What is wound around a grip, and studs. */ WRAP: 0x8f96ad } as const;
/** The rock that it is broken out of, and its crystals. They are a little lighter, so that people find them in the dark of the Glowing Deeps. */
export const NIGHT = { deep: 0x1f2540, main: 0x424c70, pale: 0xb4c2e2 } as const;
/** Its hits, from their shade to their core. */
export const NIGHT_HIT = [0x1c2137, 0x4a5576, 0x9dabcb, 0xedf2ff] as const;
/** The air that it moves: the lit side and the shaded one. */
export const NIGHT_AIR = [0xb9c7ec, 0x2b355a] as const;
/** The light in the cracks of the shield, from the edge in. */
export const NIGHT_LIGHT = [0x6277ad, 0xaec4f2, 0xfffbf0] as const;
/** The dark puff that the daggers vanish into, and the light around it. */
export const NIGHT_SMOKE = [0x141727, 0x262c44, 0x424c6b] as const, NIGHT_RIM = 0x8fa0c8;
export const css = (color: number) => `#${color.toString(16).padStart(6, '0')}`;
