// How you find yourself in the picture. Before, "You" stood over your own figure. Now nothing does, and whatever hides you shows your shape clearly, with a pale line around it.
// `?own-name` in the address shows how it was before. Once this is decided, take the switch out.
import { query } from '../address';

export const OWN_MARK = { name: query.has('own-name') };
