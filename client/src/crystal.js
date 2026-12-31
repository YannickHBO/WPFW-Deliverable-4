// Crystal shapes: every element gets its own uneven, faceted outline instead of rounded corners, like a crystal
// drawn in a mineral handbook. The shape comes from a key (a label, a path), so the same element always gets the
// same shape. The CSS ([data-crystal] in styles.css) cuts the corners and draws the facets from these variables.

/** A whole number from a text, the same on every visit. */
function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Random numbers from a seed (mulberry32): the same seed, the same numbers. */
function random(seed) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The largest corner cut in px, per size: tiny for a label, small for a button, large for a panel. */
const maxCut = { xs: 6, s: 10, m: 18, l: 30 };

/**
 * The style variables for one element's crystal: four corners, each cut with its own two lengths (a chamfer that
 * isn't 45°), at least one corner sharp and one cut long; and two facets, each a plane at its own angle.
 * @param key what the shape comes from: the element's label or path
 * @param size 'xs' (labels), 's' (buttons, pills), 'm' (cards, menus) or 'l' (panels)
 */
export function crystal(key, size = 'm') {
  const next = random(hash(`${size}:${key}`));
  const max = maxCut[size] ?? maxCut.m;
  const corners = [0, 1, 2, 3].map(() => [0.25 + next() * 0.75, 0.25 + next() * 0.75]);
  // One corner sharp, another cut long: that unevenness is what makes it a crystal and not a badge.
  const sharp = Math.floor(next() * 4);
  const long = (sharp + 1 + Math.floor(next() * 3)) % 4;
  corners[sharp] = [0, 0];
  corners[long] = [1 + next() * 0.6, 0.8 + next() * 0.7];

  const style = {};
  corners.forEach(([x, y], index) => {
    style[`--cx${index}`] = `${Math.round(x * max)}px`;
    style[`--cy${index}`] = `${Math.round(y * max)}px`;
  });
  // The facets: a light plane from one side and a dark one from the other, at uneven angles and depths.
  style['--fa1'] = `${Math.round(100 + next() * 50)}deg`;
  style['--fp1'] = `${Math.round(14 + next() * 22)}%`;
  style['--fa2'] = `${Math.round(280 + next() * 50)}deg`;
  style['--fp2'] = `${Math.round(10 + next() * 18)}%`;
  return style;
}

/**
 * What becomes a crystal, and how deep its corners may be cut. 'cut' crystals are cut themselves instead of getting
 * layers behind their content: what scrolls (the layers would scroll along) and what fills its box to the corners.
 */
const crystals = [
  ['.menu-toggle, .button, .photo-viewer__button, .skip-link, .handwriting-toggle, .a11y-bar__button, .scroll-cue', 's'],
  ['.quiz-regions__link, .running-nav a, .stream-charts__toggle, .plan-blocks__button, .plan-dialog__button, .quiz__toggle, .explained__step', 's'],
  ['.badge, .tag, .activity-flag, .demo-card__tag, .explained__token', 'xs'],
  ['.notice, .stat-tile, .plan-tray', 's'],
  ['.content-card, .quiz__game, .quiz-board, .quiz-help, .quiz__paused, .quiz__map-message, .demo-card, .explained', 'm'],
  ['.route-map, .stream-charts, .zone-bar, .hr-run, .confirm-dialog, .background-entry, .home-panel, .skills', 'm'],
  // A cut crystal cuts its content too: the tighter its padding, the smaller its corners.
  ['.quiz-map', 'm', 'cut'],
  ['.upload-log', 's', 'cut'],
  ['.activity-log', 'xs', 'cut'],
  // Form fields can't hold the edge and face layers: cut too.
  ['.form-field :is(input:not([type="checkbox"], [type="radio"], [type="file"]), textarea), .project-search input', 'm', 'cut'],
  // Photos: cut like the rest, the image fills the face. Not in the full-size viewer: there the whole photo shows.
  ['.profile-image', 'l', 'cut'],
  ['.blog-gallery__open', 'm', 'cut'],
  ['.before-after__frame', 'm', 'cut'],
  ['.nav-menu', 'l']
];

const done = new WeakSet();

/** Where an element sits among its parents, so two buttons with the same label still get their own shape. */
function place(element) {
  const steps = [];
  for (let node = element; node && node.parentElement && steps.length < 3; node = node.parentElement) {
    steps.push(Array.prototype.indexOf.call(node.parentElement.children, node));
  }
  return steps.join('.');
}

function shape(element, size, mode) {
  if (done.has(element)) return;
  done.add(element);
  if (mode === 'cut') element.dataset.crystalCut = '';
  // A component can name its crystal itself (data-crystal="menu-toggle"); otherwise its label and place name it.
  const label = element.getAttribute('aria-label') || element.textContent.trim().slice(0, 40);
  const key = element.dataset.crystal || `${element.className}:${label}:${place(element)}`;
  if (!element.hasAttribute('data-crystal')) element.dataset.crystal = '';
  Object.entries(crystal(key, size)).forEach(([name, value]) => element.style.setProperty(name, value));
}

function shapeAll(root) {
  crystals.forEach(([selector, size, mode]) => {
    if (root.matches?.(selector)) shape(root, size, mode);
    root.querySelectorAll?.(selector).forEach((element) => shape(element, size, mode));
  });
}

/**
 * Gives every button, pill and label on the page its crystal, also the ones that appear later. A MutationObserver
 * runs before the browser paints, so nothing shows up round first.
 */
export function watchCrystals(root = document.body) {
  shapeAll(root);
  new MutationObserver((changes) => {
    changes.forEach((change) => {
      if (change.type === 'attributes') shapeAll(change.target);
      change.addedNodes.forEach((node) => {
        if (node.nodeType === Node.ELEMENT_NODE) shapeAll(node);
      });
    });
  }).observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
}
