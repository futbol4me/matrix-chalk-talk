/*
 * desmos-graphs.js — THE FILE TO EDIT to update the Scaling Desmos Notebooks
 * (recommended 3-Notebook BETA route) or the collapsed Legacy built-in graphs.
 *
 * How this data table drives the UI (see initOneDesmosBox in src/desmos.js):
 *   - Entries with `tab: 'scaling'` and `notebookCard: true` render as the
 *     responsive 3-Notebook card deck that launches full-screen Desmos Notebooks.
 *   - Entries with `tab: 'scaling-legacy'` render inside the collapsed
 *     <details> "Legacy route" drawer and are lazy-loaded only if opened.
 *
 * To publish or swap a Notebook:
 *   1. In Desmos Notebook, click Save -> Share -> copy the /notebook/<hash>/view link.
 *   2. Paste that link into `url` below.
 *   3. Run `npm run build` and push to main.
 */
const DESMOS_GRAPHS = [
  // ---------- Recommended route (BETA): Three Desmos Notebooks ----------
  {
    tab: 'scaling',
    button: 'Part 1: Vectors',
    badge: 'Notebook 1 of 3',
    notebookCard: true,
    title: 'Vectors: Scale, Add, and Combine',
    summary:
      'Pull a vector out of the origin, see why position is relative, explore scaling and head-to-tail addition, hit targets with au + bv, and see a 2×2 matrix as a coded map.',
    steps: [
      'Build a vector from (0, 0) and watch identical copies move everywhere at once',
      'Scale, add head-to-tail (u + v = v + u), and combine any two vectors au + bv',
      'Lock your own u and v to hit a target dot, then walk along the columns as a coded map',
    ],
    ctaLabel: 'Start Part 1: Vectors →',
    url: 'https://www.desmos.com/notebook/sxfxmlc1vi/view',
  },
  {
    tab: 'scaling',
    button: 'Part 2: Scaling',
    badge: 'Notebook 2 of 3',
    notebookCard: true,
    title: 'Scaling You Know',
    summary:
      'A quick refresher with handles locked to the axes — stretch left and right, up and down, match the ellipse, and see how every shape on the grid scales together.',
    steps: [
      'Stretch left and right — drag the red arrow',
      'Stretch up and down — scale both axes, then use one purple corner dot',
      'Connect back to Algebra 2 curves, match the ellipse, and scale everything',
    ],
    ctaLabel: 'Start Part 2: Scaling →',
    url: 'https://www.desmos.com/notebook/3sexo7vzal/view',
  },
  {
    tab: 'scaling',
    button: 'Part 3: Turning the Paper',
    badge: 'Notebook 3 of 3',
    notebookCard: true,
    title: 'Turning the Paper — Cutting the Handles Loose',
    summary:
      'Cut the red and green handles off the axes and explore freely — see how two arrows turn into four numbers, move points and curves, and fly a star in 3D.',
    steps: [
      'Play with free handles — turn, slant, and flip the grid on your own',
      'Watch two arrows become four numbers and follow points across the grid',
      'Drop a whole curve on the grid and watch four numbers fly a star in 3D',
    ],
    ctaLabel: 'Start Part 3: Turning the Paper →',
    url: 'https://www.desmos.com/notebook/fiveziy4mf/view',
  },
  {
    tab: 'scaling',
    button: 'Bonus: Eigenvectors',
    badge: 'New · Bonus Notebook',
    notebookCard: true,
    title: 'Eigenvectors — Arrows That Stay on Their Line',
    summary:
      'Just added bonus notebook: explore which directions only stretch or flip without turning off their line when the grid transforms.',
    steps: [
      'Spot vectors that stay on their own span under a 2×2 transformation',
      'See how eigenvalues measure the stretch factor along those special lines',
      'Test different matrices and watch invariant directions appear',
    ],
    ctaLabel: 'Open Bonus: Eigenvectors →',
    url: 'https://www.desmos.com/notebook/1ggk8oixdd/view',
  },
];
