import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import { useT } from '../language.js';

/*
 * /explained: a sentence followed through a language model, to go with the blog post on mechanistic interpretability.
 * One diagram that plays by itself: the tokens appear, become numbers, the signal travels through the layers as dots,
 * and the answer comes out. "Look inside" shows a feature, and the button replaces it with another one, as Anthropic did
 * with Claude. Everything is drawn from two clocks, so the same picture comes back for every moment; with animations
 * off each step jumps straight to its end.
 * The weights and activations are made up, from a fixed seed so the picture is the same on every visit.
 */

/*
 * The sentences, each with the feature an experiment by Anthropic swapped:
 * - legs: "A global workspace in language models" (2026): "spider" lights up; with "ant" in its place the answer is 6.
 * - Dallas: "On the Biology of a Large Language Model" (March 2025, Claude 3.5 Haiku): "Fact: the capital of the state
 *   containing Dallas is" gives Austin; Texas swapped for California gives Sacramento.
 * - small: the same paper: 'The opposite of "small" is "' gives big; with the synonym features in the place of the
 *   antonym ones the model gives "a language-appropriate synonym". The paper names no word: "little" is our example.
 * The probabilities are made up; only the winners follow the papers.
 */
const SENTENCES = [
  {
    id: 'legs',
    label: ['Legs', 'Poten'],
    text: 'The number of legs on the animal that spins webs is',
    reads: ['The number of legs on an ', 'ant', ' is …'],
    tokens: ['The', 'number', 'of', 'legs', 'on', 'the', 'animal', 'that', 'spins', 'webs', 'is'],
    outputs: ['8', 'eight', '6', 'six'],
    probabilities: { base: [0.68, 0.17, 0.09, 0.03], swapped: [0.06, 0.02, 0.7, 0.17] },
    features: ['spider', 'ant'],
    seed: 11,
    feature: [
      <>One point stands for a concept, a <strong>feature</strong>: &ldquo;spider&rdquo;, although that word isn&apos;t in the sentence.</>,
      <>Eén punt staat voor een begrip, een <strong>feature</strong>: &ldquo;spider&rdquo; (spin), hoewel dat woord niet in de zin staat.</>
    ],
    swapped: [
      <>With &ldquo;ant&rdquo; in its place the answer becomes 6: the model really uses the <strong>feature</strong>.</>,
      <>Met &ldquo;ant&rdquo; (mier) op zijn plek wordt het antwoord 6: het model gebruikt de <strong>feature</strong> echt.</>
    ]
  },
  {
    id: 'dallas',
    label: ['Dallas', 'Dallas'],
    text: 'Fact: the capital of the state containing Dallas is',
    reads: ['Fact: the capital of ', 'California', ' is …'],
    tokens: ['Fact', ':', 'the', 'capital', 'of', 'the', 'state', 'containing', 'Dallas', 'is'],
    outputs: ['Austin', 'Houston', 'Sacramento', 'Texas'],
    probabilities: { base: [0.71, 0.09, 0.02, 0.1], swapped: [0.04, 0.02, 0.74, 0.05] },
    features: ['Texas', 'California'],
    seed: 23,
    feature: [
      <>One point stands for &ldquo;Texas&rdquo;: a <strong>feature</strong> for a step the model takes in between. Dallas, so Texas, so Austin.</>,
      <>Eén punt staat voor &ldquo;Texas&rdquo;: een <strong>feature</strong> voor een tussenstap die het model zelf zet. Dallas, dus Texas, dus Austin.</>
    ],
    swapped: [
      <>With &ldquo;California&rdquo; in its place the answer becomes Sacramento: the model really takes that step.</>,
      <>Met &ldquo;California&rdquo; op zijn plek wordt het antwoord Sacramento: het model zet die stap echt.</>
    ]
  },
  {
    id: 'small',
    label: ['Small', 'Klein'],
    text: 'The opposite of "small" is "',
    reads: ['A ', 'synonym', ' of "small" is "…'],
    tokens: ['The', 'opposite', 'of', '"', 'small', '"', 'is', '"'],
    outputs: ['big', 'large', 'little', 'tiny'],
    probabilities: { base: [0.64, 0.27, 0.02, 0.01], swapped: [0.03, 0.02, 0.61, 0.24] },
    features: ['opposite', 'synonym'],
    seed: 37,
    feature: [
      <>One point stands for what to do with the word, apart from the word itself: a <strong>feature</strong> for &ldquo;opposite&rdquo;.</>,
      <>Eén punt staat voor wat er met het woord moet gebeuren, los van het woord zelf: een <strong>feature</strong> voor &ldquo;opposite&rdquo; (tegendeel).</>
    ],
    swapped: [
      <>With &ldquo;synonym&rdquo; in its place the answer becomes a word with the same meaning: the model really uses the <strong>feature</strong>.</>,
      <>Met &ldquo;synonym&rdquo; op zijn plek wordt het antwoord een woord met dezelfde betekenis: het model gebruikt de <strong>feature</strong> echt.</>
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
      <>The numbers flow through <strong>layers</strong>. Every line is a <strong>weight</strong>, learned in training; what a point passes on is its <strong>activation</strong>.</>,
      <>De getallen stromen door <strong>lagen</strong>. Elke lijn is een <strong>gewicht</strong>, geleerd tijdens de training; wat een punt doorgeeft is zijn <strong>activatie</strong>.</>
    ]
  },
  {
    label: ['Prediction', 'Voorspelling'],
    text: (sentence) => {
      const answer = sentence.outputs[winner(sentence, 'base')];
      return [
        <>The last layer gives every possible next token a <strong>probability</strong>. &ldquo;{answer}&rdquo; wins and is added to the sentence.</>,
        <>De laatste laag geeft elk mogelijk volgend token een <strong>kans</strong>. &ldquo;{answer}&rdquo; wint en komt achter de zin.</>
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
/* The swap has a clock of its own, so it can play while the main one stands still or rewinds. */
const SWAP_TIME = 2000;
const STEP = 500; // one layer further, during the swap
/* What hovering a step brings out in the diagram. */
const PARTS = ['tokens', 'embedding', 'layers', 'prediction', 'feature'];

/* Two drawings of the same model: wide for a screen, narrow (fewer layers and points) for a phone. The rows are for the
   longest sentence; a shorter one is centred. Per sentence, the two feature points (the first, and what replaces it). */
const WIDE = {
  width: 960, height: 400, font: 16, label: 12, output: 14,
  tokenX: 120, rowTop: 44, rowGap: 30, rows: 11,
  strip: { x: 132, cells: 6, size: 9, gap: 2 },
  layers: [290, 400, 510, 620], nodes: 10, nodeTop: 56, nodeGap: 32, radius: 8,
  featureLayer: 2, featureNodes: [[3, 6], [5, 2], [7, 4]],
  out: { x: 720, top: 140, gap: 40, labelX: 736, barX: 836, barDy: -3, barMax: 80, percentX: 958, percentDy: 0 },
  particles: 30
};
const NARROW = {
  width: 400, height: 420, font: 14, label: 13, output: 12,
  tokenX: 90, rowTop: 44, rowGap: 30, rows: 11,
  strip: { x: 98, cells: 4, size: 7, gap: 2 },
  layers: [180, 230, 280], nodes: 8, nodeTop: 60, nodeGap: 40, radius: 7,
  featureLayer: 1, featureNodes: [[2, 5], [4, 1], [6, 3]],
  out: { x: 312, top: 130, gap: 56, labelX: 326, barX: 326, barDy: 10, barMax: 44, percentX: 398, percentDy: 13 },
  narrow: true,
  particles: 20
};

const MODELS = {
  wide: SENTENCES.map((sentence, index) => build(WIDE, sentence, index)),
  narrow: SENTENCES.map((sentence, index) => build(NARROW, sentence, index))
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

/** Positions, weights, activations and the paths of the dots, computed once per drawing and sentence. */
function build(g, sentence, which) {
  const random = seeded(sentence.seed);
  const top = g.rowTop + ((g.rows - sentence.tokens.length) * g.rowGap) / 2;
  const rowY = (index) => top + index * g.rowGap;
  const stripEnd = g.strip.x + g.strip.cells * (g.strip.size + g.strip.gap) - g.strip.gap;
  const columns = [
    sentence.tokens.map((_, index) => ({ x: stripEnd + 3, y: rowY(index), r: 0 })),
    ...g.layers.map((x) => Array.from({ length: g.nodes }, (_, index) => ({ x, y: g.nodeTop + index * g.nodeGap, r: g.radius }))),
    sentence.outputs.map((_, index) => ({ x: g.out.x, y: g.out.top + index * g.out.gap, r: g.radius }))
  ];
  const last = g.layers.length;
  const featureNodes = g.featureNodes[which];
  const featureOut = g.featureLayer + 1;

  // The lines between two columns, shortened to the edge of each point.
  const edges = columns.slice(1).map((to, k) => {
    const list = [];
    columns[k].forEach((a, i) => to.forEach((b) => {
      const chance = k === featureOut && featureNodes.includes(i) ? 0.75 : k === last ? 0.55 : 0.26;
      if (random() >= chance) return;
      const length = Math.hypot(b.x - a.x, b.y - a.y);
      const ux = (b.x - a.x) / length;
      const uy = (b.y - a.y) / length;
      list.push({
        i, x1: a.x + ux * (a.r + 1), y1: a.y + uy * (a.r + 1), x2: b.x - ux * (b.r + 1), y2: b.y - uy * (b.r + 1),
        weight: 0.15 + 0.3 * random()
      });
    }));
    return list;
  });

  const dots = (list) => Array.from({ length: g.particles }, () => ({
    edge: list[Math.floor(random() * list.length)],
    delay: random() * 0.4
  }));
  const particles = edges.map(dots);
  const swapParticles = {
    base: dots(edges[featureOut].filter((edge) => edge.i === featureNodes[0])),
    swapped: dots(edges[featureOut].filter((edge) => edge.i === featureNodes[1]))
  };

  const layer = () => Array.from({ length: g.nodes }, () => 0.08 + 0.9 * random() ** 1.7);
  const base = g.layers.map(layer);
  const other = g.layers.map(layer);
  const withFeature = (values, first, second) =>
    values.map((value, index) => (index === featureNodes[0] ? first : index === featureNodes[1] ? second : value * 0.6));
  const levels = {
    base: base.map((values, k) => (k === g.featureLayer ? withFeature(values, 1, 0.06) : values)),
    swapped: base.map((values, k) => (k === g.featureLayer ? withFeature(values, 0.06, 1) : k > g.featureLayer ? other[k] : values))
  };

  const embedding = sentence.tokens.map(() => Array.from({ length: g.strip.cells }, () =>
    (random() < 0.5 ? -1 : 1) * (0.15 + 0.85 * random())));

  return { g, sentence, rowY, stripEnd, columns, edges, particles, swapParticles, levels, embedding, featureNodes };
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
/** The answer at this moment: which output, how far its line is drawn, its text faded in and typed in the console.
    During a swap the old answer leaves (and is backspaced) and the new one comes. */
function answerAt(sentence, time, swap, swapTime) {
  const swapping = swap.from !== swap.to;
  const leaving = swapping && swapTime < 200;
  const away = !swapping ? 1 : leaving ? 1 - ramp(swapTime, 0, 200) : null;
  return {
    best: winner(sentence, leaving ? swap.from : swap.to),
    line: ramp(time, START[3] + 1400, 500) * (away ?? ramp(swapTime, SWAP_TIME - 500, 400)),
    text: ramp(time, START[3] + 1700, 300) * (away ?? ramp(swapTime, SWAP_TIME - 300, 250)),
    typed: ramp(time, START[3] + 1700, 400) * (away ?? ramp(swapTime, SWAP_TIME - 400, 350))
  };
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
 * so a step never jumps. Without animations it is at the target at once. `restart` (a new value) starts it again after
 * `reset` put it somewhere else.
 */
function useClock(target, initial, noMotion, { forward = 1, restart } = {}) {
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
        : at < target ? Math.min(target, at + elapsed * forward) : Math.max(target, at - elapsed * REWIND);
      current.current = next;
      setTime(next);
      if (next !== target) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, noMotion, forward, restart]);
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
  // It plays by itself up to the answer; without animations it waits at the first step.
  const [target, setTarget] = useState(noMotion ? END[0] - 1 : END[3] - 1);
  const [time, resetTime] = useClock(target, -500, noMotion, { restart: which });
  const [swap, setSwap] = useState({ from: 'base', to: 'base', quiet: false });
  const [swapTime, resetSwap] = useClock(SWAP_TIME, SWAP_TIME, noMotion, { forward: swap.quiet ? 3 : 1, restart: swap });
  const [focus, setFocus] = useState(null);
  const phase = phaseAt(time);
  const rewinding = time > target;
  const shown = rewinding ? phaseAt(target) : phase; // caption and button already follow where it is going back to
  const progress = ramp(time, START[phase], END[phase] - START[phase] - 200);
  const swapped = swap.to === 'swapped';
  const [first, second] = sentence.features;

  /** Another sentence starts from the beginning, and plays by itself again. */
  function choose(index) {
    if (index === which) return;
    setWhich(index);
    setSwap({ from: 'base', to: 'base', quiet: false });
    resetSwap(SWAP_TIME);
    resetTime(noMotion ? END[0] - 1 : -500);
    setTarget(noMotion ? END[0] - 1 : END[3] - 1);
  }

  /** To the end of a step: further plays it, back rewinds. Before the feature, a swapped feature quietly goes back. */
  function go(to) {
    if (to < FEATURE && swapped) {
      setSwap({ from: 'swapped', to: 'base', quiet: true });
      resetSwap(0);
    }
    setTarget(END[to] - 1);
  }

  function toggle() {
    if (swapTime < SWAP_TIME) return; // still swapping
    setSwap({ from: swap.to, to: swapped ? 'base' : 'swapped', quiet: false });
    resetSwap(0);
  }

  const action = shown < 3 ? { label: t('Next', 'Volgende'), onClick: () => go(shown + 1) }
    : shown === 3 ? { label: t('Look inside', 'Kijk erin'), onClick: () => go(FEATURE) }
      : swapped ? { label: t(`Back to “${first}”`, `Terug naar “${first}”`), onClick: toggle, pressed: true }
        : { label: t(`Try “${second}”`, `Probeer “${second}”`), onClick: toggle, pressed: false };
  const caption = shown === FEATURE && swapped ? sentence.swapped : PHASES[shown].text(sentence);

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

        <p className="explained__caption" aria-live="polite">
          <span key={`${sentence.id}-${shown}-${swapped}`} className="explained__caption-text">{t(...caption)}</span>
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
                  onClick={() => go(index)}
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
          <button type="button" className="button" aria-pressed={action.pressed} onClick={action.onClick}>
            {action.label}
          </button>
        </div>
      </section>

      <p className="explained__note">
        {t(
          'Simplified: real models have dozens of layers, billions of weights and thousands of numbers per token. The replacements repeat experiments by Anthropic (2025 and 2026).',
          'Vereenvoudigd: echte modellen hebben tientallen lagen, miljarden gewichten en duizenden getallen per token. Het vervangen herhaalt experimenten van Anthropic (2025 en 2026).'
        )}
      </p>
    </main>
  );
}

/** The whole model at one moment of the two clocks. The parts are groups, so a hovered step can bring its own out. */
function Diagram({ model, time, phase, swap, swapTime, focus, moving }) {
  const t = useT();
  const { g, sentence, rowY, stripEnd, columns, edges, particles, swapParticles, levels, embedding, featureNodes } = model;
  const layerCount = g.layers.length;
  const featureLayer = g.featureLayer;
  const span = (START[3] - 400 - START[2]) / layerCount; // one layer, in the first run
  const litAt = (k) => ramp(time, START[2] + (k + 1) * span - 200, 350);

  // How far the swap is, per layer after the feature, and for the outputs.
  const swapping = swap.from !== swap.to;
  const swapAt = (k) => ramp(swapTime, 300 + (k - featureLayer) * STEP - 100, 300);
  const featureMix = ramp(swapTime, 0, 300);
  const outputMix = ramp(swapTime, 300 + (layerCount - featureLayer) * STEP - 100, 400);
  const level = (k, index) => {
    const from = levels[swap.from][k][index];
    const to = levels[swap.to][k][index];
    return k < featureLayer ? from : mix(from, to, k === featureLayer ? featureMix : swapAt(k));
  };
  const probability = (index) =>
    mix(sentence.probabilities[swap.from][index], sentence.probabilities[swap.to][index], outputMix);

  const dim = ramp(time, START[FEATURE], 400);
  const featureShown = ramp(time, START[FEATURE] + 200, 400);
  const bars = smooth(ramp(time, START[3] + 700, 800));

  // The answer below the sentence, and the line it takes there; during a swap it leaves and comes back.
  const { best, line: answerLine, text: answerText } = answerAt(sentence, time, swap, swapTime);
  const answerY = rowY(sentence.tokens.length) + 4;
  const bottom = columns.at(-1).at(-1);
  const curve = `M ${bottom.x} ${bottom.y + g.radius + 6} C ${bottom.x} ${g.height - 6}, ${g.tokenX + 120} ${g.height - 6}, ${g.tokenX + 10} ${answerY}`;

  // The dots: per window of a clock, the dots of one set of lines. Only forward: rewinding shows none.
  const windows = moving ? [
    ...edges.slice(0, layerCount).map((_, k) => ({ k, at: time, start: START[2] + k * span, duration: span })),
    { k: layerCount, at: time, start: START[3], duration: 800 }
  ] : [];
  if (moving && swapping && !swap.quiet) {
    for (let k = featureLayer + 1; k <= layerCount; k++) {
      windows.push({ k, at: swapTime, start: 300 + (k - featureLayer - 1) * STEP, duration: STEP, first: k === featureLayer + 1 });
    }
  }
  const dots = windows.flatMap(({ k, at, start, duration, first }) => {
    const local = (at - start) / duration;
    if (local <= 0 || local >= 1) return [];
    return (first ? swapParticles[swap.to] : particles[k]).flatMap(({ edge, delay }, index) => {
      const along = (local - delay) / 0.6;
      if (!edge || along <= 0 || along >= 1) return [];
      const eased = smooth(along);
      return [{
        key: `${k}-${first ? 's' : ''}${index}`,
        x: mix(edge.x1, edge.x2, eased),
        y: mix(edge.y1, edge.y2, eased),
        shown: Math.min(1, along * 5, (1 - along) * 5)
      }];
    });
  });

  const current = [0, 1, 2, 3, 2][phase];
  // On a phone the words speak for themselves, and "embedding" gets the room above its numbers.
  const labels = [
    !g.narrow && { text: t('tokens', 'tokens'), x: g.tokenX, anchor: 'end' },
    g.narrow ? { text: 'embedding', x: (g.strip.x + stripEnd) / 2, anchor: 'middle' } : { text: 'embedding', x: g.strip.x, anchor: 'start' },
    { text: t('layers', 'lagen'), x: (g.layers[0] + g.layers.at(-1)) / 2, anchor: 'middle' },
    { text: t('prediction', 'voorspelling'), x: g.out.percentX, anchor: 'end' }
  ];
  const isFeature = (k, index) => k === featureLayer && featureNodes.includes(index);
  const node = (k, index) => {
    const value = level(k, index);
    const feature = isFeature(k, index);
    const fade = 1 - dim * 0.75 * (feature ? 1 - value : 1);
    return (
      <circle
        className="explained__node"
        cx={g.layers[k]}
        cy={columns[k + 1][index].y}
        r={g.radius}
        fillOpacity={litAt(k) * value * fade * (feature ? 1 - featureShown : 1)}
        strokeOpacity={0.9 * fade}
      />
    );
  };

  return (
    <svg
      className="explained__diagram"
      viewBox={`0 0 ${g.width} ${g.height}`}
      data-focus={focus === null ? undefined : PARTS[focus]}
      role="img"
      aria-label={t(
        `Diagram: "${sentence.text}" becomes numbers, flows through layers of points and comes out as probabilities for the next token.`,
        `Diagram: "${sentence.text}" wordt getallen, stroomt door lagen van punten en komt eruit als kansen voor het volgende token.`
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
        >
          {label.text}
        </text>
      ))}

      <g className="explained__part" data-part="layers">
        <g className={`explained__edges${dim > 0 && phase === FEATURE ? ' is-dim' : ''}`}>
          {edges.map((list, k) => list.map((edge, index) => (
            <line key={`${k}-${index}`} x1={edge.x1} y1={edge.y1} x2={edge.x2} y2={edge.y2} strokeOpacity={edge.weight} />
          )))}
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
        {embedding.map((values, index) => values.map((value, cell) => {
          const shown = smooth(ramp(time, TYPING + index * 100, 300));
          const filled = ramp(time, START[1] + index * 60 + cell * 30, 250);
          return (
            <rect
              key={`${index}-${cell}`}
              className={`explained__cell ${value > 0 ? 'is-positive' : 'is-negative'}`}
              x={g.strip.x + cell * (g.strip.size + g.strip.gap)}
              y={rowY(index) - g.strip.size / 2}
              width={g.strip.size}
              height={g.strip.size}
              fillOpacity={Math.abs(value) * filled * (1 - dim * 0.6)}
              strokeOpacity={0.6 * shown * (1 - dim * 0.6)}
            />
          );
        }))}
      </g>

      <g className="explained__part" data-part="layers">
        {g.layers.map((_, k) => columns[k + 1].map((__, index) => (
          isFeature(k, index) ? null : <g key={`${k}-${index}`}>{node(k, index)}</g>
        )))}
      </g>

      <g className="explained__part" data-part="feature">
        {featureNodes.map((index, order) => (
          <g key={index}>
            {node(featureLayer, index)}
            <Feature
              node={columns[featureLayer + 1][index]}
              g={g}
              value={level(featureLayer, index) * litAt(featureLayer) * featureShown}
              name={sentence.features[order]}
            />
          </g>
        ))}
      </g>

      <g className="explained__part" data-part="prediction">
        {sentence.outputs.map((token, index) => {
          const output = columns.at(-1)[index];
          const value = probability(index);
          return (
            <g key={token}>
              <circle
                className="explained__node"
                cx={output.x}
                cy={output.y}
                r={g.radius}
                fillOpacity={bars * (0.1 + 0.9 * value / 0.7)}
                strokeOpacity={0.9}
              />
              <text className="explained__output" x={g.out.labelX} y={output.y} dy="0.35em" fontSize={g.output} lang="en">
                {token}
              </text>
              <rect
                className={`explained__bar${index === best ? ' is-winner' : ''}`}
                x={g.out.barX}
                y={output.y + g.out.barDy}
                width={Math.max(0, g.out.barMax * Math.min(1, value / 0.7) * bars)}
                height={6}
              />
              <text
                className="explained__percent"
                x={g.out.percentX}
                y={output.y + g.out.percentDy}
                dy="0.35em"
                textAnchor="end"
                fontSize={g.label - 1}
                fillOpacity={bars}
              >
                {percent(value)}
              </text>
            </g>
          );
        })}

        <path className="explained__curve" d={curve} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - answerLine} />
        <text
          className="explained__answer"
          x={g.tokenX}
          y={answerY}
          dy="0.35em"
          textAnchor="end"
          fontSize={g.narrow ? g.font : g.font + 2} // on a phone, "Sacramento" still fits
          fillOpacity={answerText}
          lang="en"
        >
          {sentence.outputs[best]}
        </text>
      </g>

      {dots.map((dot) => (
        <circle key={dot.key} className="explained__particle" cx={dot.x} cy={dot.y} r={3} fillOpacity={dot.shown} />
      ))}
    </svg>
  );
}

/**
 * The console, like a terminal session with a model: the prompt is typed after ">>>", a spinner turns while the model
 * works, the answer is printed below it and a new ">>>" waits for the next prompt. With a feature replaced, a comment
 * under the prompt says how the model now reads it. An invisible copy with every line keeps the console at its full
 * height, so the page never moves; the spare room is at the bottom, as in a terminal. Untyped text is there but
 * invisible, so a line doesn't wrap differently while it is typed. A screen reader gets the whole text at once.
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
  const reads = <>{sentence.reads[0]}<strong>{sentence.reads[1]}</strong>{sentence.reads[2]}</>;
  const cursor = <span className="explained__cursor" />;
  const mark = <span className="explained__mark">&gt;&gt;&gt;</span>;
  const comment = (
    <p className="explained__reads">
      # <span lang={t('en', 'nl')}>{t('reads as', 'leest als')}</span>: {reads}
    </p>
  );

  return (
    <div className="explained__console">
      <p className="is-visually-hidden">
        {t('Prompt', 'Prompt')}: <span lang="en">{prompt}</span>
        {swapped && <> {t('Reads as', 'Leest als')}: <span lang="en">{reads}</span></>}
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

/** A feature point: violet, with a ring and its name above it once it is shown. */
function Feature({ node, g, value: level, name }) {
  const value = clamp((level - 0.1) / 0.9);
  return (
    <>
      <circle className="explained__feature" cx={node.x} cy={node.y} r={g.radius} fillOpacity={value} />
      <circle className="explained__ring" cx={node.x} cy={node.y} r={g.radius + 4} strokeOpacity={value} />
      <text
        className="explained__feature-name"
        x={node.x}
        y={node.y - g.radius - 9}
        textAnchor="middle"
        fontSize={g.label + 1}
        fillOpacity={value}
        strokeOpacity={value}
        lang="en"
      >
        {name}
      </text>
    </>
  );
}
