// How large the rare trees are. In a file of its own, because the things of the world and the rules for cutting wood both need it.
/** What `look` says of one, so that its drawing takes a treetop of its own: from here on. */
export const RARE_LOOKS = 90, RARE_LOOK = { golden: RARE_LOOKS, ember: RARE_LOOKS + 1, moon: RARE_LOOKS } as const;
/** How big one is next to a usual tree, and how wide its foot is for walking. Large enough to see from far off. */
export const RARE_SIZE = 1.4, RARE_FOOT = 0.7;
