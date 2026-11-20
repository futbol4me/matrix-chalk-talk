/*
 * desmos.js — graphs built in Desmos, embedded in the page's tabs.
 *
 * Each graph is made and saved on desmos.com, then shown in an <iframe> (a
 * window onto another web page). An embedded graph is self-contained: it
 * cannot talk to the rest of this page, so it does not follow the typed
 * matrices or the chalkboard. Everything it shows is set up inside Desmos.
 *
 * Today the Scaling tab is all Desmos. Any tab can hold Desmos graphs: give
 * it an empty container marked data-desmos-tab="<tab name>" in body.html,
 * and list the graphs below.
 *
 * To add a graph: in Desmos, open the graph, choose Share → Embed, copy the
 * address inside src="…", and add an entry to DESMOS_GRAPHS.
 *
 * Uses from core.js: $ and $$.
 * Used by main.js (start-up, and loading a tab's graphs when it is opened).
 */

/*
 * Every embedded graph, in the order it appears in its tab.
 *   tab    which tab it goes in (the name after # in the address)
 *   title  what it shows, read out by screen readers
 *   url    the embed address ("...?embed")
 */
const DESMOS_GRAPHS = [
  {
    tab: 'scaling',
    title: 'Scaling in a matrix multiply',
    url: 'https://www.desmos.com/calculator/ohyiqrfrhj?embed',
  },
];

/* Draw an empty frame for each graph in its tab's container. The graphs themselves load in loadDesmosGraphs. */
function initDesmosGraphs() {
  $$('[data-desmos-tab]').forEach((container) => {
    container.innerHTML = DESMOS_GRAPHS.filter((graph) => graph.tab === container.dataset.desmosTab)
      .map(
        (graph) =>
          `<iframe class="desmos-frame" data-url="${graph.url}" title="Desmos graph: ${graph.title}" allowfullscreen></iframe>`,
      )
      .join('');
  });
}

/*
 * Point the frames in one tab at their graphs. main.js calls this whenever a tab is shown.
 * TRICK: the frames are created without a src and only get one here. Until
 * someone opens a tab with a graph, the page never contacts desmos.com, so
 * the other tabs load faster and keep working offline.
 */
function loadDesmosGraphs(tabName) {
  $$(`[data-desmos-tab="${tabName}"] .desmos-frame:not([src])`).forEach((frame) => {
    frame.src = frame.dataset.url;
  });
}
