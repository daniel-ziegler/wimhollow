// The lines of a tooltip about the patchwork: each begins with the arrow that is on the board for the same thing.
/** What a patch is for one of its pieces: a bonus, a penalty, or the piece that triggers it. */
export type Tone = 'gains' | 'pays' | 'sets';
/** The arrow, a name, and what happens. */
export const row = (tone: Tone, name: string, text: string) => `<p class="row ${tone}"><i class="${tone}"></i><span><b>${name}:</b> ${text}</span></p>`;
/** What the green arrow is called, everywhere. */
export const TRIGGER = 'Triggered by';
/** What a triggered patch does. It never says what triggers it, because the green arrow shows that, and the word itself is explained in words.ts. */
export const onTrigger = (text: string) => row('gains', 'On trigger', text);
/** Something to know that is neither good nor bad. */
export const aside = (text: string) => `<p class="none">${text}</p>`;
