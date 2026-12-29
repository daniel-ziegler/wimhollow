// The cave that a solved puzzle opens: the closer view while you are in it.
import type { StartScreen } from './screen';
const TRY = new URLSearchParams(location.search).get('cave');
export const cave: StartScreen = app => ({
  frame() {
    if (!TRY) return;
    const [x, z] = TRY === 'in' ? [234.5 - 0.7 * 0.669, 190.7 - 0.7 * 0.743] : [234.5 + 0.4 * 0.669, 190.7 + 0.4 * 0.743];
    app.look({ x: x!, z: z!, wide: TRY === 'in' ? 9 : 13, deep: TRY === 'in' ? 8.2 : 10.5 });
  },
});
