// Whether the newer looks of the plainest places show. Only the page that compares them with how it was before turns one off (ui/features/look-try.ts). Once a look is decided, take its switch out.
export type Prettier = 'crystals' | 'springs' | 'brook';
export const PRETTIER: Record<Prettier, boolean> = { crystals: true, springs: true, brook: true };
