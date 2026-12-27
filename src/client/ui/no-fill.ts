/**
 * For text boxes that aren't about who somebody is. Password managers look past `autocomplete="off"`, and once wrote a player's name into the bag's search.
 * Each has its own word for "leave this alone": 1Password, LastPass, Bitwarden and Dashlane, in this order.
 */
export const NO_FILL = 'autocomplete="off" data-1p-ignore data-lpignore="true" data-bwignore data-form-type="other"';
