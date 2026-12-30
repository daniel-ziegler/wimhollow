// Whether the small inventory with its one window for all other menus is on. The pages from before it are still in the code, for worlds without gear.
/** offered: whether there is a button to change between this and the page before. */
export const gearTop: { offered: boolean; on: boolean } = { offered: false, on: true };
export function changePage() { gearTop.on = !gearTop.on; }
