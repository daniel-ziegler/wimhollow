/** An item with its article: "a Silver Axe", "an Amber Axe". */
export const aName = (name: string) => `${/^[AEIOU]/.test(name) ? 'an' : 'a'} ${name}`;
