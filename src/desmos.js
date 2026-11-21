/*
 * desmos.js — shows the Desmos buttons, teaching messages and graph frame.
 *
 * You normally do not need to change this file. To add, rename or reorder
 * buttons, edit desmos-graphs.js instead.
 *
 * How it works: each tab that wants Desmos graphs has an empty box in
 * body.html marked data-desmos-tab="<tab name>". For each such box, this file
 * builds a row of buttons (one per block in DESMOS_GRAPHS for that tab), a
 * message area, and one <iframe>: a window that shows a page from another
 * website, here a Desmos graph. Clicking a button swaps the message and
 * points the window at a different graph.
 *
 * An embedded graph cannot talk to the rest of this page, so it does not
 * follow the typed matrices or the chalkboard.
 *
 * Uses from core.js: $ and $. Uses from desmos-graphs.js: DESMOS_GRAPHS.
 * Uses the KaTeX and marked libraries, which build.js pastes into the page.
 * Used by main.js: initDesmosGraphs() at start-up, loadDesmosGraphs(tab) when a tab is shown.
 */

/* Which button is pressed on each tab, e.g. { scaling: 0 }. */
const pressedDesmosButton = {};
/* Tabs whose graph has been loaded at least once (see loadDesmosGraphs). */
const desmosTabsLoaded = new Set();

/* The blocks from DESMOS_GRAPHS that belong on one tab, in order. */
function graphsForTab(tabName) {
  return DESMOS_GRAPHS.filter((graph) => graph.tab === tabName);
}

/*
 * Turn a Desmos link, however it was copied, into the address for the frame.
 *   https://www.desmos.com/calculator/abc123        → https://www.desmos.com/calculator/abc123?embed
 *   https://www.desmos.com/calculator/abc123?embed  → the same
 * Without "?embed", Desmos would show its full calculator with all its menus.
 * Other Desmos links (such as notebooks) are used exactly as pasted.
 */
function embedAddress(url) {
  const address = url.trim();
  if (!address.includes('/calculator/')) return address;
  const withoutExtras = address.split(/[?#]/)[0]; // drop anything after ? or #
  return withoutExtras + '?embed';
}

/*
 * Turn a teaching message into HTML: Markdown for the text, LaTeX for the math.
 *   $...$     inline math, e.g. $f(x) \to 2f(x)$
 *   $$...$$   display math, centered on its own line
 *   \$        a plain dollar sign
 * KaTeX draws the math and marked handles the Markdown; build.js pastes both
 * libraries into the page. A LaTeX typo shows up in red instead of breaking
 * the page (throwOnError: false).
 *
 * TRICK: the math is taken out first and replaced with placeholder words,
 * then the Markdown is processed, then the typeset math is put back. That
 * way Markdown never sees the math, so a * or _ inside a formula cannot be
 * mistaken for bold or italics.
 */
function renderMessage(text) {
  if (!text) return '';
  const typesetMath = [];
  const keepMath = (latex, displayMode) => {
    typesetMath.push(katex.renderToString(latex, { displayMode, throwOnError: false }));
    return `MATHPIECE${typesetMath.length - 1}END`;
  };
  const withPlaceholders = text
    .replace(/\\\$/g, 'DOLLARSIGN') // \$ means a real dollar sign, not math
    .replace(/\$\$([\s\S]+?)\$\$/g, (whole, latex) => keepMath(latex, true)) // display math may span lines
    .replace(/\$([^$\n]+?)\$/g, (whole, latex) => keepMath(latex, false));
  const html = marked.parse(withPlaceholders, { breaks: true }); // breaks: a new line in the message is a new line on screen
  return html
    .replace(/MATHPIECE(\d+)END/g, (whole, index) => typesetMath[Number(index)])
    .replace(/DOLLARSIGN/g, '$');
}

/* Build the buttons, message area and frame for every Desmos box on the page. Runs once at start-up. */
function initDesmosGraphs() {
  $$('[data-desmos-tab]').forEach((box) => {
    const tabName = box.dataset.desmosTab;
    const buttons = graphsForTab(tabName)
      .map((graph, index) => `<button type="button" data-graph="${index}">${graph.button}</button>`)
      .join('');
    box.innerHTML =
      `<div class="segmented desmos-buttons" role="group" aria-label="Choose a graph">${buttons}</div>` +
      '<div class="desmos-view">' +
      '<iframe class="desmos-frame" allowfullscreen></iframe>' +
      '<p class="desmos-missing" hidden>No Desmos link yet for this button. Paste one into src/desmos-graphs.js.</p>' +
      '<div class="desmos-message"></div>' +
      '</div>';

    /*
     * TRICK: one click listener on the whole box handles every button, even
     * buttons added later. `closest` finds the button that was clicked (or
     * contains what was clicked), and data-graph says which one it is.
     */
    box.addEventListener('click', (event) => {
      const button = event.target.closest('button[data-graph]');
      if (button) showDesmosGraph(tabName, Number(button.dataset.graph));
    });

    // Show the first button's message now. Its graph waits until the tab is opened.
    showDesmosGraph(tabName, 0);
  });
}

/* Press button number `index` on a tab: show its message and, once the tab has been opened, its graph. */
function showDesmosGraph(tabName, index) {
  const box = $(`[data-desmos-tab="${tabName}"]`);
  const graph = graphsForTab(tabName)[index];
  if (!box || !graph) return;
  pressedDesmosButton[tabName] = index;

  // Light up the pressed button (aria-pressed also tells screen readers which one is on).
  $$('.desmos-buttons button', box).forEach((button) => {
    button.setAttribute('aria-pressed', Number(button.dataset.graph) === index);
  });

  // The teaching message (hidden when the block has none).
  const message = $('.desmos-message', box);
  message.innerHTML = renderMessage(graph.message || '');
  message.hidden = !graph.message;

  // The graph, or a note if this button has no link yet.
  const frame = $('.desmos-frame', box);
  const missingNote = $('.desmos-missing', box);
  const hasLink = graph.url.trim() !== '';
  frame.hidden = !hasLink;
  missingNote.hidden = hasLink;
  if (hasLink && desmosTabsLoaded.has(tabName)) {
    frame.title = 'Desmos graph: ' + graph.button; // read out by screen readers
    frame.src = embedAddress(graph.url);
  }
}

/*
 * Called by main.js every time a tab is shown. The first time, load the graph of the pressed button.
 * TRICK: until then the frame has no address, so the page never contacts
 * desmos.com unless someone opens this tab. The other tabs load faster and
 * keep working offline.
 */
function loadDesmosGraphs(tabName) {
  if (desmosTabsLoaded.has(tabName) || !graphsForTab(tabName).length) return;
  desmosTabsLoaded.add(tabName);
  showDesmosGraph(tabName, pressedDesmosButton[tabName] || 0);
}
