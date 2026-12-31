// What passes through the plants by itself. Only for looks, and 0 turns one off.
import { tuned } from '../../tune';

export const PASSES = tuned('leather_boots', 'Plants around burning and defeated enemies', { foes: 1, falls: 1 }, {
  foes: ['Burning enemies light the plants they run through', 0, 2], falls: ['A defeated enemy parts the plants', 0, 2],
});
