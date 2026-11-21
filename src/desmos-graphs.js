/*
 * desmos-graphs.js — THE FILE TO EDIT to change the Desmos buttons.
 *
 * Each block below is one button. Clicking a button shows its teaching
 * message and loads its Desmos graph into the frame. The buttons appear in
 * the same order as the blocks.
 *
 * HOW TO ADD A BUTTON
 *   1. In Desmos, save your graph, then copy its link from the address bar
 *      (it looks like https://www.desmos.com/calculator/abc123xyz).
 *   2. Copy one whole block below, from { to }, including the comma after it.
 *   3. Paste it where you want the new button, and change:
 *        button   the words on the button
 *        message  the teaching message shown next to the graph
 *        url      the Desmos link, pasted exactly as you copied it
 *   4. Save, then run `npm run build` and reload the page.
 *
 * Tips:
 *   - The message is plain text. Simple HTML also works: <b>bold</b>, <i>italic</i>, <br> for a new line.
 *   - Leave url as '' if you have not made the graph yet; the button then says the link is missing.
 *   - tab says which tab the button belongs on. 'scaling' is the Scaling tab.
 *   - Watch the punctuation: each value is inside 'single quotes', and each block ends with },
 *     If a message needs an apostrophe, write it as \' (for example: 'Desmos\'s graph').
 */
const DESMOS_GRAPHS = [
  {
    tab: 'scaling',
    button: 'Scaling you know',
    message: 'This is scaling as you know it: f(x) → 2f(x) or f(x/2).',
    url: 'https://www.desmos.com/calculator/tzjabnceqh',
  },
  {
    tab: 'scaling',
    button: 'Matrix scaling',
    message: 'Now matrix scaling: f(x) → whoa!',
    url: 'https://www.desmos.com/notebook/wraukv5tzr/view'
  },
];
