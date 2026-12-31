import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Link } from 'react-router-dom';
import { getBlogPosts } from '../api/blogPosts.js';
import useApiData from '../hooks/useApiData.js';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import { useT } from '../language.js';

/* A link to this page in a post's text: "/explained" after a space or bracket, or the full address. */
const LINKS_HERE = /(^|[\s(])\/explained\b|yannickvanvulpen\.com\/explained\b/m;

/*
 * /explained: a sentence followed through a language model, to go with the blog post on mechanistic interpretability.
 * One diagram that plays by itself, drawn as a transformer: every token becomes a strip of numbers, in each layer the
 * tokens take in information from earlier tokens (attention, the curved lines) and their numbers are rewritten, and the
 * last token's numbers give the probabilities for the next one. Last it shows a feature, a pattern over some of the
 * last token's numbers, and the button replaces it with another one, as Anthropic did with Claude. Everything is drawn
 * from the clock, so the same picture comes back for every moment; the swap and the wait after a step have clocks of
 * their own. With animations off each step jumps straight to its end.
 * The weights and activations are made up, from a fixed seed so the picture is the same on every visit.
 */

/*
 * The sentences, each with the feature an experiment by Anthropic swapped:
 * - legs: "A global workspace in language models" (2026): "spider" lights up; with "ant" in its place the answer is 6.
 * - Dallas: "On the Biology of a Large Language Model" (March 2025, Claude 3.5 Haiku): "Fact: the capital of the state
 *   containing Dallas is" gives Austin; Texas swapped for California gives Sacramento. Here without the "Fact:" in front,
 *   which only tells the model a fact is coming.
 * - small: the same paper: 'The opposite of "small" is "' gives big; with the synonym features in the place of the
 *   antonym ones the model gives "a language-appropriate synonym". The paper names no word: "little" is our example.
 *   Here without the quotes, which only make the model answer with one word between them.
 * The probabilities are made up; only the winners follow the papers.
 */
const SENTENCES = [
  {
    id: 'legs',
    label: ['Legs', 'Poten'],
    text: 'The number of legs on the animal that spins webs is',
    idea: 'the animal that spins webs', // the words the model makes its first feature of
    tokens: ['The', 'number', 'of', 'legs', 'on', 'the', 'animal', 'that', 'spins', 'webs', 'is'],
    outputs: ['8', 'eight', '6', 'six'],
    probabilities: { base: [0.68, 0.17, 0.09, 0.03], swapped: [0.06, 0.02, 0.7, 0.17] },
    features: ['spider', 'ant'],
    attention: [[9, 8], [6, 8, 9], [3, 1], [3, 1]], // webs, spins → the animal → legs, number
    seed: 11,
    feature: [
      <>On its way, the model works out that the animal is a spider, although that word is nowhere in the prompt. That idea is a pattern over many numbers at once: a <strong>feature</strong>.</>,
      <>Onderweg bedenkt het model zelf dat het dier een spin is, hoewel dat woord nergens in de prompt staat. Dat idee is een patroon over veel getallen tegelijk: een <strong>feature</strong>.</>
    ],
    swapped: [
      <>With the pattern for &ldquo;ant&rdquo; in its place the answer becomes 6: the model really uses the <strong>feature</strong>.</>,
      <>Met het patroon voor &ldquo;ant&rdquo; (mier) op zijn plek wordt het antwoord 6: het model gebruikt de <strong>feature</strong> echt.</>
    ]
  },
  {
    id: 'dallas',
    label: ['Dallas', 'Dallas'],
    text: 'The capital of the state containing Dallas is',
    idea: 'the state containing Dallas',
    tokens: ['The', 'capital', 'of', 'the', 'state', 'containing', 'Dallas', 'is'],
    outputs: ['Austin', 'Houston', 'Sacramento', 'Texas'],
    probabilities: { base: [0.71, 0.09, 0.02, 0.1], swapped: [0.04, 0.02, 0.74, 0.05] },
    features: ['Texas', 'California'],
    attention: [[6], [6, 4], [1, 4], [1]], // Dallas → the state → capital
    seed: 23,
    feature: [
      <>Before it answers, the model works out that Dallas lies in Texas; nobody wrote that down. That idea is a pattern over many numbers at once: a <strong>feature</strong>.</>,
      <>Voor het antwoordt, bedenkt het model zelf dat Dallas in Texas ligt; dat staat nergens. Dat idee is een patroon over veel getallen tegelijk: een <strong>feature</strong>.</>
    ],
    swapped: [
      <>With the pattern for &ldquo;California&rdquo; in its place the answer becomes Sacramento: the model really takes that step.</>,
      <>Met het patroon voor &ldquo;California&rdquo; op zijn plek wordt het antwoord Sacramento: het model zet die stap echt.</>
    ]
  },
  {
    id: 'small',
    label: ['Small', 'Klein'],
    text: 'The opposite of small is',
    idea: null, // the feature is the task itself
    tokens: ['The', 'opposite', 'of', 'small', 'is'],
    outputs: ['big', 'large', 'little', 'tiny'],
    probabilities: { base: [0.64, 0.27, 0.02, 0.01], swapped: [0.03, 0.02, 0.61, 0.24] },
    features: ['opposite', 'synonym'],
    attention: [[3], [1, 3], [1], [3]], // small, opposite
    seed: 37,
    feature: [
      <>The model has to work out what to do with &ldquo;small&rdquo;: give its opposite. That task is a pattern over many numbers at once: a <strong>feature</strong>.</>,
      <>Het model moet bedenken wat het met &ldquo;small&rdquo; moet doen: het tegendeel geven. Die opdracht is een patroon over veel getallen tegelijk: een <strong>feature</strong>.</>
    ],
    swapped: [
      <>With the pattern for &ldquo;synonym&rdquo; in its place the answer becomes a word with the same meaning: the model really uses the <strong>feature</strong>.</>,
      <>Met het patroon voor &ldquo;synonym&rdquo; op zijn plek wordt het antwoord een woord met dezelfde betekenis: het model gebruikt de <strong>feature</strong> echt.</>
    ]
  }
];

/* The caption of each step; the feature step has its text in the sentence. */
const PHASES = [
  {
    label: ['Tokens', 'Tokens'],
    text: (sentence) => [
      <>A model doesn&apos;t read words but <strong>tokens</strong>: pieces of text. This sentence has {sentence.tokens.length}.</>,
      <>Een model leest geen woorden maar <strong>tokens</strong>: stukjes tekst. Deze zin heeft er {sentence.tokens.length}.</>
    ]
  },
  {
    label: ['Embedding', 'Embedding'],
    text: () => [
      <>Each token becomes a list of numbers: an <strong>embedding</strong>. A few here, thousands in a real model.</>,
      <>Elk token wordt een rij getallen: een <strong>embedding</strong>. Hier een paar, in een echt model duizenden.</>
    ]
  },
  {
    label: ['Layers', 'Lagen'],
    text: () => [
      <>In each <strong>layer</strong> a token first takes in information from earlier tokens through <strong>attention</strong> (the curved lines), then its numbers are rewritten. How is set by <strong>weights</strong> learned in training; the numbers themselves are <strong>activations</strong>.</>,
      <>In elke <strong>laag</strong> haalt een token eerst informatie op bij eerdere tokens via <strong>attention</strong> (de gebogen lijnen), daarna worden zijn getallen herschreven. Hoe, ligt vast in <strong>gewichten</strong> die tijdens de training zijn geleerd; de getallen zelf zijn <strong>activaties</strong>.</>
    ]
  },
  {
    label: ['Prediction', 'Voorspelling'],
    text: (sentence) => {
      const answer = sentence.outputs[winner(sentence, 'base')];
      return [
        <>From the last token&apos;s numbers, every token the model knows gets a <strong>probability</strong> to come next. It picks one by those odds, usually the likeliest: &ldquo;{answer}&rdquo;.</>,
        <>Uit de getallen van het laatste token krijgt elk token dat het model kent een <strong>kans</strong> om te volgen. Het kiest er een naar die kansen, meestal de waarschijnlijkste: &ldquo;{answer}&rdquo;.</>
      ];
    }
  },
  {
    label: ['Feature', 'Feature'],
    text: (sentence) => sentence.feature
  }
];

/* The clock, in milliseconds. Each phase runs from its start to the next one; everything in it is done 200 ms before
   its end, so a phase stops at END - 1. A step further plays; a step back rewinds, REWIND times as fast. The first
   phase starts with the prompt being typed in the console (TYPING); after that its tokens appear in the diagram. */
const TYPING = 1600;
const START = [0, 3200, 4600, 9000, 11200];
const END = [3200, 4600, 9000, 11200, 12400];
const FEATURE = 4;
const REWIND = 5;
const HURRY = 6; // forward through what is left of a step, after "Next" or a later step is clicked
/* The swap has a clock of its own, so it can play while the main one stands still or rewinds. */
const SWAP_TIME = 2000;
const STEP = 500; // one layer further, during the swap
/* Playing by itself: per word of a caption, and at least, before the next step starts. */
const READING = 400;
const MIN_WAIT = 2000;
/* What hovering a step brings out in the diagram. */
const PARTS = ['tokens', 'embedding', 'layers', 'prediction', 'feature'];

/* Two drawings of the same model: wide for a screen, narrow (fewer layers and numbers) for a phone. The rows are for
   the longest sentence; a shorter one is centred. Each token has a strip of numbers per column: the embedding, then
   one per layer. A feature is a pattern over some of the last token's numbers in one layer: per drawing the numbers of
   the first concept and of the one that replaces it. They share some, as features in a real model do. */
const WIDE = {
  width: 960, height: 400, font: 16, label: 12, output: 14,
  tokenX: 120, rowTop: 44, rowGap: 30, rows: 11,
  strip: { x: 132, cells: 8, size: 7, gap: 1 }, columnGap: 66,
  layers: 4, featureLayer: 2, patterns: [[0, 2, 3, 6], [1, 2, 5, 6]],
  out: { x: 750, top: 140, gap: 40, marker: 10, labelX: 768, barX: 768, barDy: 11, barMax: 190, percentX: 958, percentDy: 0 },
  particles: 30
};
const NARROW = {
  width: 400, height: 420, font: 14, label: 13, output: 11,
  tokenX: 90, rowTop: 44, rowGap: 30, rows: 11,
  strip: { x: 98, cells: 6, size: 5, gap: 1 }, columnGap: 16,
  layers: 3, featureLayer: 1, patterns: [[0, 2, 4], [1, 2, 5]],
  out: { x: 312, top: 130, gap: 56, marker: 8, labelX: 326, barX: 326, barDy: 10, barMax: 44, percentX: 398, percentDy: 13 },
  narrow: true,
  particles: 20
};

const MODELS = {
  wide: SENTENCES.map((sentence) => build(WIDE, sentence)),
  narrow: SENTENCES.map((sentence) => build(NARROW, sentence))
};

/** A small seeded random generator (mulberry32): the same "random" model on every visit. */
function seeded(seed) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let next = Math.imul(state ^ (state >>> 15), 1 | state);
    next = (next + Math.imul(next ^ (next >>> 7), 61 | next)) ^ next;
    return ((next ^ (next >>> 14)) >>> 0) / 4294967296;
  };
}

/** A function, not a const: MODELS above is built while the module loads. */
function clampSigned(value) {
  return Math.max(-1, Math.min(1, value));
}

/** Positions, lines, numbers and the paths of the dots, computed once per drawing and sentence. */
function build(g, sentence) {
  const random = seeded(sentence.seed);
  const count = sentence.tokens.length;
  const last = count - 1;
  const top = g.rowTop + ((g.rows - count) * g.rowGap) / 2;
  const rowY = (index) => top + index * g.rowGap;
  const stripWidth = g.strip.cells * (g.strip.size + g.strip.gap) - g.strip.gap;
  const columnX = (column) => g.strip.x + column * (stripWidth + g.columnGap);
  const outputY = (index) => g.out.top + index * g.out.gap;

  // The lines into each layer. Every token keeps its own numbers (a straight line) and, through attention, takes in
  // some of what earlier tokens hold (a curve). Never from a later token: a model reads from left to right. The last
  // token, the one that predicts, looks at the words of the sentence that matter.
  const edges = Array.from({ length: g.layers }, (_, k) => {
    const list = [];
    for (let to = 0; to < count; to++) {
      list.push({ from: to, to, weight: 0.3, attention: false });
      const sources = to === last ? sentence.attention[k] : to > 0 ? [Math.floor(random() * to)] : [];
      for (const from of sources) {
        list.push({ from, to, weight: to === last ? 0.9 : 0.15 + 0.25 * random(), attention: true });
      }
    }
    return list.map((edge) => ({
      ...edge, x1: columnX(k) + stripWidth + 2, y1: rowY(edge.from), x2: columnX(k + 1) - 2, y2: rowY(edge.to)
    }));
  });
  // From the last token's final numbers to the possible next tokens.
  edges.push(sentence.outputs.map((_, index) => ({
    from: last, to: index, weight: 0.4, attention: false,
    x1: columnX(g.layers) + stripWidth + 2, y1: rowY(last), x2: g.out.x - 2, y2: outputY(index)
  })));

  // The dots: more of them on the stronger lines.
  const pick = (list) => {
    let left = random() * list.reduce((sum, edge) => sum + edge.weight, 0);
    return list.find((edge) => (left -= edge.weight) < 0) ?? list.at(-1);
  };
  const dots = (list) => Array.from({ length: g.particles }, () => ({ edge: pick(list), delay: random() * 0.4 }));
  const particles = edges.map(dots);
  // During a swap the change runs along the last token's own line, from the feature on.
  const swapParticles = edges.map((list, k) => dots(k < g.layers ? list.filter((edge) => edge.from === last && edge.to === last) : list));

  // The numbers per column, token and position: the embedding, then each layer rewrites part of them. A real model also
  // keeps one list of numbers per token and changes it in every layer.
  const embedding = sentence.tokens.map(() => Array.from({ length: g.strip.cells }, () =>
    (random() < 0.5 ? -1 : 1) * (0.15 + 0.85 * random())));
  const base = [embedding];
  for (let k = 0; k < g.layers; k++) {
    base.push(base.at(-1).map((values) => values.map((value) => clampSigned(value + (random() - 0.5) * 1.2))));
  }
  // In the feature's layer the last token carries the pattern of its concept: those numbers high, the other
  // concept's low. The replacement changes only the last token, from that layer on.
  const [first, second] = g.patterns;
  const feature = g.featureLayer + 1;
  const withPattern = (values, on, off) =>
    values.map((value, index) => (on.includes(index) ? 0.8 + 0.2 * random() : off.includes(index) ? 0.05 : value));
  base[feature][last] = withPattern(base[feature][last], first, second);
  const numbers = {
    base,
    swapped: base.map((column, c) => (c < feature ? column : column.map((values, row) => {
      if (row !== last) return values;
      return c === feature ? withPattern(values, second, first) : values.map(() => (random() - 0.5) * 2);
    })))
  };

  return { g, sentence, last, rowY, stripWidth, columnX, outputY, edges, particles, swapParticles, numbers };
}

const clamp = (value) => Math.min(1, Math.max(0, value));
const ramp = (time, start, duration) => clamp((time - start) / duration);
const smooth = (value) => value * value * (3 - 2 * value);
const mix = (from, to, amount) => from + (to - from) * amount;
const percent = (value) => `${Math.round(value * 100)}%`;
function winner(sentence, concept) {
  const probabilities = sentence.probabilities[concept];
  return probabilities.indexOf(Math.max(...probabilities));
}
/** The answer at this moment: which output, how far it has travelled from the list into the sentence, and how much of
    it is typed in the console. During a swap the old answer goes back (and is backspaced) and the new one comes. */
function answerAt(sentence, time, swap, swapTime) {
  const swapping = swap.from !== swap.to;
  const leaving = swapping && swapTime < 200;
  const away = !swapping ? 1 : leaving ? 1 - ramp(swapTime, 0, 200) : null;
  return {
    best: winner(sentence, leaving ? swap.from : swap.to),
    travel: ramp(time, START[3] + 1100, 850) * (away ?? ramp(swapTime, SWAP_TIME - 900, 850)),
    typed: ramp(time, START[3] + 1700, 280) * (away ?? ramp(swapTime, SWAP_TIME - 300, 280))
  };
}

/** The text of a caption, for counting its words. */
function textOf(node) {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  return node?.props ? textOf(node.props.children) : '';
}

const phaseAt = (time) => Math.max(0, START.findLastIndex((start) => time >= start));

/* Media queries and the site's own "no animations" setting, read without effects. */
const subscribeMedia = (query) => (onChange) => {
  const list = window.matchMedia(query);
  list.addEventListener('change', onChange);
  return () => list.removeEventListener('change', onChange);
};
const narrowQuery = '(max-width: 560px)';
const subscribeNarrow = subscribeMedia(narrowQuery);
const getNarrow = () => window.matchMedia(narrowQuery).matches;
const motionQuery = '(prefers-reduced-motion: reduce)';
const subscribeMotionQuery = subscribeMedia(motionQuery);
function subscribeMotion(onChange) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  const stop = subscribeMotionQuery(onChange);
  return () => {
    observer.disconnect();
    stop();
  };
}
const getNoMotion = () =>
  document.documentElement.classList.contains('a11y-no-motion') || window.matchMedia(motionQuery).matches;

/**
 * A clock that moves to `target` from wherever it is: forward at `forward` times real time, back REWIND times as fast,
 * so a step never jumps. Before `hurry` it goes forward HURRY times as fast. Without animations it is at the target at
 * once. `restart` (a new value) starts it again after `reset` put it somewhere else.
 */
function useClock(target, initial, noMotion, { forward = 1, hurry = -Infinity, restart } = {}) {
  const [time, setTime] = useState(noMotion ? target : initial);
  const current = useRef(time);
  useEffect(() => {
    let frame;
    let last;
    const tick = (now) => {
      const elapsed = last === undefined ? 0 : Math.min(now - last, 64);
      last = now;
      const at = current.current;
      const next = noMotion ? target
        : at < target ? Math.min(target, at + elapsed * (at < hurry ? HURRY : forward))
          : Math.max(target, at - elapsed * REWIND);
      current.current = next;
      setTime(next);
      if (next !== target) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, noMotion, forward, hurry, restart]);
  const reset = (value) => {
    current.current = value;
    setTime(value);
  };
  return [time, reset];
}

export default function ExplainedPage() {
  const t = useT();
  useDocumentTitle(t('Inside a language model', 'In een taalmodel'));
  const narrow = useSyncExternalStore(subscribeNarrow, getNarrow);
  const noMotion = useSyncExternalStore(subscribeMotion, getNoMotion);
  const [which, setWhich] = useState(0);
  const sentence = SENTENCES[which];
  // It plays every step by itself, the feature included, and waits at the end of each until its caption can be read.
  // Without animations it waits at the first step. Picking a step stops it; "Next" goes on at once and keeps it playing.
  const [auto, setAuto] = useState(!noMotion);
  const [target, setTarget] = useState(END[0] - 1);
  const [hurry, setHurry] = useState(-Infinity);
  const [time, resetTime] = useClock(target, -500, noMotion, { hurry, restart: which });
  const [swap, setSwap] = useState({ from: 'base', to: 'base', quiet: false });
  const [swapTime, resetSwap] = useClock(SWAP_TIME, SWAP_TIME, noMotion, { forward: swap.quiet ? 3 : 1, restart: swap });
  const [focus, setFocus] = useState(null);
  // The blog post this page goes with, which lists the research the swaps repeat: the post that links here. Found by
  // that link rather than by its id, so it is the right post on every database. Until it is found, the note has no link.
  const { data: posts } = useApiData(getBlogPosts);
  const post = Array.isArray(posts)
    ? posts.find((item) => LINKS_HERE.test(item.content) || LINKS_HERE.test(item.contentNl ?? ''))
    : undefined;
  const sources = (text) => post && <>; {text[0]} <Link to={`/blog/${post.id}`} className="text-link">{text[1]}</Link></>;
  const phase = phaseAt(time);
  const rewinding = time > target;
  const shown = rewinding ? phaseAt(target) : phase; // caption and button already follow where it is going back to
  const swapped = swap.to === 'swapped';

  // Playing by itself, each step waits at its end until its caption can be read: the reading time, less the time the
  // caption was already on screen while the step played. The wait has a clock of its own, so the step's underline
  // fills over the step and its wait together.
  const waits = PHASES.map((item, step) => Math.max(
    MIN_WAIT,
    textOf(t(...item.text(sentence))).trim().split(/\s+/).length * READING - (END[step] - START[step])
  ));
  const [hold, setHold] = useState({ step: -1, length: 0 });
  const [held, resetHeld] = useClock(hold.length, 0, false, { restart: hold });
  useEffect(() => {
    if (!auto || time !== target || target >= END[FEATURE] - 1) return;
    const step = phaseAt(target);
    if (hold.step === step) return;
    resetHeld(0);
    setHold({ step, length: waits[step] });
  }, [auto, time, target, hold.step, waits, resetHeld]);
  useEffect(() => {
    if (auto && hold.step >= 0 && held >= hold.length) setTarget(END[hold.step + 1] - 1);
  }, [auto, hold, held]);
  const playing = auto && phase < FEATURE && !rewinding;
  const progress = playing
    ? clamp((time - START[phase] + (hold.step === phase ? held : 0)) / (END[phase] - START[phase] + waits[phase]))
    : ramp(time, START[phase], END[phase] - START[phase] - 200);

  /** Another sentence starts from the beginning, and plays by itself again. */
  function choose(index) {
    if (index === which) return;
    setWhich(index);
    setSwap({ from: 'base', to: 'base', quiet: false });
    resetSwap(SWAP_TIME);
    resetTime(noMotion ? END[0] - 1 : -500);
    setTarget(END[0] - 1);
    setAuto(!noMotion);
    setHold({ step: -1, length: 0 });
    setHurry(-Infinity);
  }

  /**
   * To the end of a step: further plays it, back rewinds. What is left before that step is run through quickly, so
   * "Next" responds at once, also halfway through a step. Before the feature, a swapped feature quietly goes back.
   */
  function go(to) {
    setHurry(to > shown ? START[to] : -Infinity);
    if (to < FEATURE && swapped) {
      setSwap({ from: 'swapped', to: 'base', quiet: true });
      resetSwap(0);
    }
    setHold({ step: -1, length: 0 }); // no waiting for the caption of the step it leaves
    setTarget(END[to] - 1);
  }

  function toggle() {
    if (swapTime < SWAP_TIME) return; // still swapping
    setSwap({ from: swap.to, to: swapped ? 'base' : 'swapped', quiet: false });
    resetSwap(0);
  }

  // One button, always as wide as its longest label: "Next" until the feature, then a toggle that swaps the feature
  // (pressed while swapped). The caption and the console say what is in its place.
  const labels = { next: t('Next', 'Volgende'), swap: t('Swap feature', 'Wissel feature') };
  const action = shown < FEATURE ? { label: labels.next, onClick: () => go(shown + 1) }
    : { label: labels.swap, onClick: toggle, pressed: swapped };
  // Once it no longer plays by itself, hovering a step shows that step's caption.
  const browsing = (!auto || target === END[FEATURE] - 1) && !rewinding;
  const told = browsing && focus !== null ? focus : shown;
  const caption = told === FEATURE && swapped ? sentence.swapped : PHASES[told].text(sentence);

  return (
    <main className="page-content explained-page">
      <h1>{t('Inside a language model', 'In een taalmodel')}</h1>

      <section className="explained">
        <div className="explained__sentences" role="group" aria-label={t('Sentence', 'Zin')}>
          {SENTENCES.map((item, index) => (
            <button
              key={item.id}
              type="button"
              className="explained__step explained__pick"
              aria-pressed={index === which}
              onClick={() => choose(index)}
            >
              {t(...item.label)}
            </button>
          ))}
        </div>

        <Console sentence={sentence} time={time} swap={swap} swapTime={swapTime} />

        <Diagram
          key={sentence.id}
          model={MODELS[narrow ? 'narrow' : 'wide'][which]}
          time={time}
          phase={phase}
          swap={swap}
          swapTime={swapTime}
          focus={focus}
          moving={!noMotion && !rewinding}
        />

        {/* Every caption of the sentence is there, invisible, so the caption keeps the height of the longest and the steps
            below never move, not even when hovering one shows its caption. */}
        <p className="explained__caption" aria-live="polite">
          {[...PHASES.map((item) => item.text(sentence)), sentence.swapped].map((text, index) => (
            <span key={index} className="explained__caption-sizer" aria-hidden="true">{t(...text)}</span>
          ))}
          <span key={`${sentence.id}-${told}-${swapped}`} className="explained__caption-text">
            {t(...caption)}
          </span>
        </p>

        <div className="explained__controls">
          <ol className="explained__steps">
            {PHASES.map((item, index) => (
              <li key={item.label[0]}>
                <button
                  type="button"
                  className="explained__step"
                  aria-current={index === shown ? 'step' : undefined}
                  style={{ '--progress': index < phase ? 1 : index === phase ? progress : 0 }}
                  onClick={() => {
                    setAuto(false);
                    go(index);
                  }}
                  onMouseEnter={() => setFocus(index)}
                  onMouseLeave={() => setFocus(null)}
                  onFocus={() => setFocus(index)}
                  onBlur={() => setFocus(null)}
                >
                  {t(...item.label)}
                </button>
              </li>
            ))}
          </ol>
          <button type="button" className="button explained__action" aria-pressed={action.pressed} onClick={action.onClick}>
            {Object.values(labels).map((label) => (
              <span key={label} className="explained__action-sizer" aria-hidden="true">{label}</span>
            ))}
            <span>{action.label}</span>
          </button>
        </div>
      </section>

      <p className="explained__note">
        {t(
          <>Smaller than real: real models have dozens of layers, thousands of numbers per token and billions of weights, and a feature usually spreads over far more numbers. The swaps repeat published experiments{sources(['the sources are in the', 'blog post'])}.</>,
          <>Kleiner dan echt: echte modellen hebben tientallen lagen, duizenden getallen per token en miljarden gewichten, en een feature is meestal over veel meer getallen verspreid. Het wisselen herhaalt gepubliceerde experimenten{sources(['de bronnen staan in de', 'blogpost'])}.</>
        )}
      </p>
    </main>
  );
}

/** A point on a line between two strips: a curve that leaves and arrives level, so attention reads as a bend. */
function along(edge, t) {
  const middle = (edge.x1 + edge.x2) / 2;
  const u = 1 - t;
  return {
    x: u * u * u * edge.x1 + 3 * u * u * t * middle + 3 * u * t * t * middle + t * t * t * edge.x2,
    y: u * u * u * edge.y1 + 3 * u * u * t * edge.y1 + 3 * u * t * t * edge.y2 + t * t * t * edge.y2
  };
}

/** The whole model at one moment of the two clocks. The parts are groups, so a hovered step can bring its own out. */
function Diagram({ model, time, phase, swap, swapTime, focus, moving }) {
  const t = useT();
  const { g, sentence, last, rowY, stripWidth, columnX, outputY, edges, particles, swapParticles, numbers } = model;
  const layerCount = g.layers;
  const featureLayer = g.featureLayer;
  const featureColumn = featureLayer + 1;
  const span = (START[3] - 400 - START[2]) / layerCount; // one layer, in the first run
  // The network fills up behind the signal: the lines into a layer appear as its dots set off, the layer's strips once
  // they are halfway there, and their numbers when they arrive. Before the layers step there are only the embeddings.
  const litAt = (k) => ramp(time, START[2] + (k + 1) * span - 200, 350);
  const drawn = (k) => smooth(k < layerCount ? ramp(time, START[2] + k * span, span * 0.5) : ramp(time, START[3], 400));
  const appearAt = (k) => ramp(time, START[2] + k * span + span * 0.4, 300);
  const outputsShown = ramp(time, START[3] + 400, 300);

  // How far the swap is, per layer from the feature on, and for the outputs.
  const swapping = swap.from !== swap.to;
  const featureMix = ramp(swapTime, 0, 300);
  const swapAt = (k) => ramp(swapTime, 300 + (k - featureLayer) * STEP - 100, 300);
  const outputMix = ramp(swapTime, 300 + (layerCount - featureLayer) * STEP - 100, 400);
  const value = (column, row, index) => {
    const from = numbers[swap.from][column][row][index];
    if (row !== last || column < featureColumn) return from;
    const to = numbers[swap.to][column][row][index];
    return mix(from, to, column === featureColumn ? featureMix : swapAt(column - 1));
  };
  const probability = (index) =>
    mix(sentence.probabilities[swap.from][index], sentence.probabilities[swap.to][index], outputMix);
  // How strongly each concept's pattern is there.
  const strength = (concept) => mix(swap.from === concept ? 1 : 0, swap.to === concept ? 1 : 0, featureMix);

  const dim = ramp(time, START[FEATURE], 400);
  const featureShown = ramp(time, START[FEATURE] + 200, 400);
  const bars = smooth(ramp(time, START[3] + 700, 800));
  // The chosen token travels from the list to below the sentence, where it is the next token: out of the list to the
  // left, down between the network and the list, then along the row of the answer. Its right edge follows the route,
  // starting where its name in the list ends, so that width is measured.
  const { best, travel } = answerAt(sentence, time, swap, swapTime);
  const answerRef = useRef(null);
  const [answerWidth, setAnswerWidth] = useState(0); // per pixel of font size
  const travelling = travel > 0;
  useLayoutEffect(() => {
    const element = answerRef.current;
    if (element) setAnswerWidth(element.getComputedTextLength() / Number(element.getAttribute('font-size')));
  }, [best, travelling]);
  const answerSize = g.narrow ? g.font : g.font + 2; // on a phone, "Sacramento" still fits
  const answerY = rowY(sentence.tokens.length) + 4;
  const gap = g.out.x - 6;
  const route = [
    [g.out.labelX + answerWidth * g.output, outputY(best)],
    [gap, outputY(best)],
    [gap, answerY],
    [g.tokenX, answerY]
  ];
  const legs = route.slice(1).map(([x, y], index) => Math.hypot(x - route[index][0], y - route[index][1]));
  let left = smooth(travel) * legs.reduce((sum, length) => sum + length, 0);
  let leg = 0;
  while (leg < legs.length - 1 && left > legs[leg]) left -= legs[leg++];
  const part = legs[leg] ? Math.min(1, left / legs[leg]) : 1;
  const answer = {
    x: mix(route[leg][0], route[leg + 1][0], part),
    y: mix(route[leg][1], route[leg + 1][1], part),
    size: mix(g.output, answerSize, smooth(travel))
  };

  // The dots: per window of a clock, the dots of one set of lines. Only forward: rewinding shows none.
  const windows = moving ? [
    ...Array.from({ length: layerCount }, (_, k) => ({ k, at: time, start: START[2] + k * span, duration: span })),
    { k: layerCount, at: time, start: START[3], duration: 800 }
  ] : [];
  if (moving && swapping && !swap.quiet) {
    for (let k = featureLayer + 1; k <= layerCount; k++) {
      windows.push({ k, at: swapTime, start: 300 + (k - featureLayer - 1) * STEP, duration: STEP, swap: true });
    }
  }
  const dots = windows.flatMap(({ k, at, start, duration, swap: swapDots }) => {
    const local = (at - start) / duration;
    if (local <= 0 || local >= 1) return [];
    return (swapDots ? swapParticles : particles)[k].flatMap(({ edge, delay }, index) => {
      const progress = (local - delay) / 0.6;
      if (progress <= 0 || progress >= 1) return [];
      return [{
        key: `${k}-${swapDots ? 's' : ''}${index}`,
        ...along(edge, smooth(progress)),
        shown: Math.min(1, progress * 5, (1 - progress) * 5)
      }];
    });
  });

  const current = [0, 1, 2, 3, 2][phase];
  // On a phone the words speak for themselves, and "embedding" gets the room above its numbers. Each heading comes
  // with its part.
  const firstToken = ramp(time, TYPING, 300);
  const labels = [
    !g.narrow && { text: t('tokens', 'tokens'), x: g.tokenX, anchor: 'end', shown: firstToken },
    g.narrow
      ? { text: 'embedding', x: g.strip.x + stripWidth / 2, anchor: 'middle', shown: firstToken }
      : { text: 'embedding', x: g.strip.x, anchor: 'start', shown: firstToken },
    { text: t('layers', 'lagen'), x: (columnX(1) + columnX(layerCount) + stripWidth) / 2, anchor: 'middle', shown: appearAt(0) },
    { text: t('prediction', 'voorspelling'), x: g.out.x, anchor: 'start', shown: outputsShown }
  ];

  /** One token's strip in one column: an outline per number, filled by its value (aqua above zero, grey below). */
  const strip = (column, row, shown, filled) => {
    const fade = column === featureColumn && row === last ? 1 : 1 - dim * 0.6;
    return numbers.base[column][row].map((_, index) => {
      const number = value(column, row, index);
      return (
        <rect
          key={`${column}-${row}-${index}`}
          className={`explained__cell ${number > 0 ? 'is-positive' : 'is-negative'}`}
          x={columnX(column) + index * (g.strip.size + g.strip.gap)}
          y={rowY(row) - g.strip.size / 2}
          width={g.strip.size}
          height={g.strip.size}
          fillOpacity={Math.abs(number) * filled * fade}
          strokeOpacity={0.6 * shown * fade}
        />
      );
    });
  };

  return (
    <svg
      className="explained__diagram"
      viewBox={`0 0 ${g.width} ${g.height}`}
      data-focus={focus === null ? undefined : PARTS[focus]}
      role="img"
      aria-label={t(
        `Diagram: every token of "${sentence.text}" becomes a row of numbers. In each layer the tokens take in information from earlier tokens and their numbers are rewritten; from the last token's numbers come the probabilities for the next token.`,
        `Diagram: elk token van "${sentence.text}" wordt een rij getallen. In elke laag halen de tokens informatie op bij eerdere tokens en worden hun getallen herschreven; uit de getallen van het laatste token komen de kansen voor het volgende token.`
      )}
    >
      {labels.map((label, index) => label && (
        <text
          key={label.text}
          className={`explained__label explained__part${index === current ? ' is-current' : ''}`}
          data-part={PARTS[index]}
          x={label.x}
          y={14}
          textAnchor={label.anchor}
          fontSize={g.label}
          fillOpacity={label.shown}
        >
          {label.text}
        </text>
      ))}

      <g className="explained__part" data-part="layers">
        <g className={`explained__edges${dim > 0 && phase === FEATURE ? ' is-dim' : ''}`}>
          {edges.map((list, k) => list.map((edge, index) => {
            const middle = (edge.x1 + edge.x2) / 2;
            return (
              <path
                key={`${k}-${index}`}
                className={edge.attention ? 'is-attention' : undefined}
                d={`M ${edge.x1} ${edge.y1} C ${middle} ${edge.y1}, ${middle} ${edge.y2}, ${edge.x2} ${edge.y2}`}
                strokeOpacity={edge.weight * drawn(k)}
              />
            );
          }))}
        </g>
      </g>

      <g className="explained__part" data-part="tokens">
        {sentence.tokens.map((token, index) => {
          const shown = smooth(ramp(time, TYPING + index * 100, 300));
          return (
            <text
              key={index}
              className="explained__token"
              x={g.tokenX - (1 - shown) * 10}
              y={rowY(index)}
              dy="0.35em"
              textAnchor="end"
              fontSize={g.font}
              fillOpacity={shown}
              lang="en"
            >
              {token}
            </text>
          );
        })}
      </g>

      <g className="explained__part" data-part="embedding">
        {sentence.tokens.map((_, row) => strip(
          0, row, smooth(ramp(time, TYPING + row * 100, 300)), ramp(time, START[1] + row * 60, 400)
        ))}
      </g>

      <g className="explained__part" data-part="layers">
        {Array.from({ length: layerCount }, (_, k) => sentence.tokens.map((__, row) => (
          <g key={`${k}-${row}`}>{strip(k + 1, row, appearAt(k), litAt(k))}</g>
        )))}
      </g>

      <g className="explained__part" data-part="feature">
        {['base', 'swapped'].map((concept, order) => {
          const shown = clamp((strength(concept) * litAt(featureLayer) * featureShown - 0.1) / 0.9);
          const x = columnX(featureColumn);
          return (
            <g key={concept}>
              {g.patterns[order].map((index) => (
                <rect
                  key={index}
                  className="explained__feature"
                  x={x + index * (g.strip.size + g.strip.gap)}
                  y={rowY(last) - g.strip.size / 2}
                  width={g.strip.size}
                  height={g.strip.size}
                  fillOpacity={shown}
                />
              ))}
              <rect
                className="explained__ring"
                x={x - 3}
                y={rowY(last) - g.strip.size / 2 - 3}
                width={stripWidth + 6}
                height={g.strip.size + 6}
                strokeOpacity={shown}
              />
              <text
                className="explained__feature-name"
                x={x + stripWidth / 2}
                y={rowY(last) + g.strip.size / 2 + 16}
                textAnchor="middle"
                fontSize={g.label + 1}
                fillOpacity={shown}
                strokeOpacity={shown}
                lang="en"
              >
                {sentence.features[order]}
              </text>
            </g>
          );
        })}
      </g>

      <g className="explained__part" data-part="prediction">
        {sentence.outputs.map((token, index) => {
          const y = outputY(index);
          const chance = probability(index);
          return (
            <g key={token}>
              <rect
                className="explained__node"
                x={g.out.x}
                y={y - g.out.marker / 2}
                width={g.out.marker}
                height={g.out.marker}
                fillOpacity={bars * chance}
                strokeOpacity={0.9 * outputsShown}
              />
              <text
                className={`explained__output${index === best ? ' is-winner' : ''}`}
                x={g.out.labelX}
                y={y}
                dy="0.35em"
                fontSize={g.output}
                fillOpacity={outputsShown}
                lang="en"
              >
                {token}
              </text>
              {/* Under each token its probability as a bar; the track is 100%, so the bar shows the real share. */}
              <rect
                className="explained__track"
                x={g.out.barX}
                y={y + g.out.barDy}
                width={g.out.barMax}
                height={4}
                fillOpacity={0.25 * outputsShown}
              />
              <rect
                className={`explained__bar${index === best ? ' is-winner' : ''}`}
                x={g.out.barX}
                y={y + g.out.barDy}
                width={Math.max(0, g.out.barMax * chance * bars)}
                height={4}
              />
              <text
                className="explained__percent"
                x={g.out.percentX}
                y={y + g.out.percentDy}
                dy="0.35em"
                textAnchor="end"
                fontSize={g.label - 1}
                fillOpacity={bars}
              >
                {percent(chance)}
              </text>
            </g>
          );
        })}
        {/* The four shown are only the likeliest: the model gives every token it knows a probability. A heading over the
            list, on two lines on a phone. */}
        <text
          className="explained__percent"
          x={g.out.x}
          y={outputY(0) - (g.narrow ? 38 : 26)}
          fontSize={g.label - 1}
          fillOpacity={outputsShown}
        >
          {g.narrow ? (
            <>
              <tspan x={g.out.x}>{t('top 4 of', 'top 4 van')}</tspan>
              <tspan x={g.out.x} dy="1.2em">~{t('100,000', '100.000')}</tspan>
            </>
          ) : t('top 4 of ~100,000', 'top 4 van ~100.000')}
        </text>

        <text
          ref={answerRef}
          className="explained__answer"
          x={answer.x}
          y={answer.y}
          dy="0.35em"
          textAnchor="end"
          fontSize={answer.size}
          fillOpacity={Math.min(1, travel * 10)}
          lang="en"
        >
          {sentence.outputs[best]}
        </text>
      </g>

      {dots.map((dot) => (
        <circle key={dot.key} className="explained__particle" cx={dot.x} cy={dot.y} r={g.narrow ? 2.4 : 3} fillOpacity={dot.shown} />
      ))}
    </svg>
  );
}

/**
 * The console, like a terminal session with a model: the prompt is typed after ">>>", a spinner turns while the model
 * works, the answer is printed below it and a new ">>>" waits for the next prompt. With a feature replaced, a comment
 * under the prompt says what was swapped: not words of the prompt, but the idea the model made of them. An invisible
 * copy with every line keeps the console at its full height, so the page never moves; the spare room is at the bottom,
 * as in a terminal. Untyped text is there but invisible, so a line doesn't wrap differently while it is typed. A screen
 * reader gets the whole text at once.
 */
function Console({ sentence, time, swap, swapTime }) {
  const t = useT();
  const prompt = sentence.text;
  const typedPrompt = Math.floor(prompt.length * ramp(time, 100, TYPING - 300));
  const sent = typedPrompt === prompt.length;
  const { best, typed } = answerAt(sentence, time, swap, swapTime);
  const answer = sentence.outputs[best];
  const typedAnswer = Math.ceil(answer.length * typed);
  const swapped = swap.to === 'swapped';
  const [first, second] = sentence.features;
  const cursor = <span className="explained__cursor" />;
  const mark = <span className="explained__mark">&gt;&gt;&gt;</span>;
  const comment = (
    <p className="explained__idea">
      # {sentence.idea && <>{sentence.idea} = </>}{first} → <strong>{second}</strong>
    </p>
  );

  return (
    <div className="explained__console">
      <p className="is-visually-hidden">
        {t('Prompt', 'Prompt')}: <span lang="en">{prompt}</span>
        {swapped && <> {t('Swapped feature', 'Gewisselde feature')}: <span lang="en">{first}</span> {t('replaced by', 'vervangen door')} <span lang="en">{second}</span>.</>}
        {typed > 0 && <> {t('Answer', 'Antwoord')}: <span lang="en">{answer}</span></>}
      </p>
      <div className="explained__titlebar" aria-hidden="true">{t('language model', 'taalmodel')}</div>
      <div className="explained__screen" aria-hidden="true" lang="en">
        <div className="explained__sizer">
          <p>{mark} {prompt}</p>
          {comment}
          <p className="explained__said">{answer}</p>
          <p>{mark}</p>
        </div>
        <div>
          <p>
            {mark} {prompt.slice(0, typedPrompt)}
            {!sent && cursor}
            <span className="is-untyped">{prompt.slice(typedPrompt)}</span>
          </p>
          {swapped && comment}
          <p className="explained__said">
            {sent && typedAnswer === 0 && <span className="explained__spinner" />}
            {answer.slice(0, typedAnswer)}
            <span className="is-untyped">{answer.slice(typedAnswer) || '\u00a0'}</span>
          </p>
          <p className={typed === 1 ? undefined : 'is-untyped'}>{mark} {cursor}</p>
        </div>
      </div>
    </div>
  );
}
