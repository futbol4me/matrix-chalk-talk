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
 * WRITING THE MESSAGE
 *   The message goes between String.raw` and the closing ` (a backtick, the
 *   key left of 1). Inside it you can write freely: new lines, apostrophes,
 *   and LaTeX backslashes exactly as you would in LaTeX (\frac, \to, \vec).
 *
 *   Math:      $f(x) \to 2f(x)$          inline math between single dollar signs
 *              $$A\vec{x} = \vec{b}$$     display math, centered on its own line
 *   Text:      **bold**   *italic*   - item   (a dash at the start of a line makes a bullet list)
 *   New line:  just press Enter; a blank line starts a new paragraph.
 *   Dollar:    write \$ to show a real dollar sign.
 *
 *   Tip: build a formula in Desmos's own editor, copy it, and paste it between
 *   the dollar signs: Desmos stores its formulas as LaTeX.
 *
 *   Two things to avoid inside a message:
 *     - a backtick ` (it would end the message early)
 *     - a dollar sign right before { (write $ { with a space, not ${)
 *   A LaTeX typo does not break the page; it shows up in red so you can fix it.
 *
 * OTHER TIPS
 *   - Leave url as '' if you have not made the graph yet; the button then says the link is missing.
 *   - tab says which tab the button belongs on. 'scaling' is the Scaling tab.
 *   - button, tab and url go inside 'single quotes', and each block ends with },
 */
const DESMOS_GRAPHS = [
  {
    tab: 'scaling',
    button: 'Scaling you know',
    message: String.raw`**Scaling as you know it:**
$f(x) \to 2f(x)$ or $f(x/2)$.`,
    url: 'https://www.desmos.com/calculator/tzjabnceqh',
  },
  {
    tab: 'scaling',
    button: 'Matrix scaling',
    message: String.raw`**Matrix scaling:**
$f(x) \to$ whoa! Drag the sliders to scale each axis.`,
    url: 'https://www.desmos.com/notebook/wraukv5tzr/view',
  },
];
