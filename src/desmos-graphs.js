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
 *   - LOCAL vs DESMOS SERVER: set `localGraph: 'name'` (matching src/graphs/<name>.json)
 *     and leave `url: ''` to load from disk. To swap to Desmos's server later, just paste
 *     the saved Desmos link into `url` (non-empty `url` always takes priority over `localGraph`).
 *   - Leave both `url: ''` and no `localGraph` if you have not made the graph yet.
 *   - tab says which tab the button belongs on. 'scaling' is the Scaling tab.
 *   - button, tab and url go inside 'single quotes', and each block ends with },
 */
const DESMOS_GRAPHS = [
  {
    tab: 'scaling',
    button: 'Scaling you know',
    message: String.raw`Click and hold the **red dot**, then drag it left or right.`,
    beat1AfterDragMessage: String.raw`That was **horizontal scaling**.

See the dashed **unit square**? Click it.`,
    beatMessages: [
      String.raw`Click and hold the **red dot**, then drag it left or right.`,
      String.raw`The "magic" square brings you back to square 1 — and moves the scene forward.

Now you can scale the $x$ and $y$ axes separately. Click and drag either colored dot.`,
      String.raw`The purple dot can control the scaling of $x$ and $y$ at once!

Try dragging all three dots and notice the differences between your controls.`,
      String.raw`Now we drop a function onto our coordinate system… I hope you remember how to scale.`,
      String.raw`Match the dashed gold ellipse.`,
      String.raw`It doesn't matter what the picture looks like — **you know how to scale.**

Next, click **Matrix scaling** above to let both axes move freely.`,
    ],
    localGraph: 'scaling-scene-driver', // used while url is ''
    zoomIntro: {
      from: 120,
      to: 13.5,
      functionTo: 7.2,
      functionBeat: 4,
      aspect: 4 / 3,
      delayMs: 500,
      durationMs: 2600,
    }, // tiny square -> graph paper -> full grid functions
    url: '', // paste a desmos.com/calculator/... link here to swap back to Desmos's server
  },
  {
    tab: 'scaling',
    button: 'Matrix scaling',
    message: String.raw`Remember our one-way sliders?`,
    localGraph: 'matrix-scaling-intro', // used while url is ''
    matrixIntro: true,
    url: '', // paste a desmos.com link (e.g. https://www.desmos.com/notebook/wraukv5tzr/view) to use Desmos's server
  },
  {
    tab: 'scaling',
    button: 'Scaling Notebook',
    notebookCard: true,
    title: 'Interactive Scaling Notebook (Desmos)',
    summary:
      'Explore scaling full screen in Desmos Notebook — clean mobile layout, thumb-friendly Reset & Replay buttons, and zero clutter. Use the link at the bottom of the notebook to jump right back to Matrix Multiplication.',
    steps: [
      'Stretch left and right — drag the red basis arrow',
      'Stretch up and down — scale both axes independently',
      'Scale shapes & curves, then return for on-paper Matrix Multiplication',
    ],
    url: 'https://www.desmos.com/notebook/qkznbhp3la/view',
  },
];
