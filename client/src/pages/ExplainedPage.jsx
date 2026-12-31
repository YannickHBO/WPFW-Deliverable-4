import { useId, useState, useSyncExternalStore } from 'react';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import { useT } from '../language.js';

/*
 * /explained: one sentence followed through a language model, in five steps, to go with the blog post on mechanistic
 * interpretability. The network is a toy with made-up numbers: small enough to see, shaped like the real thing. The
 * last step repeats an experiment Anthropic did with Claude in 2026 (A global workspace in language models): a concept
 * that lights up without being written, and the answer that changes when it is swapped.
 */

const SENTENCE = ['The', 'number', 'of', 'legs', 'on', 'the', 'animal', 'that', 'spins', 'webs', 'is'];

/** Random numbers from a seed (mulberry32): the same picture on every visit. */
function random(seed) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const next = random(20261231);

/** Each token's embedding: six numbers between 0 and 1, drawn as a column of cells. */
const EMBEDDINGS = SENTENCE.map(() => Array.from({ length: 6 }, () => next()));

// The network: the input (the embedding), three hidden layers and the output (four candidate tokens).
const SIZES = [6, 6, 6, 6, 4];

// Two layouts. The drawing scales as a whole, its text too: a phone gets a narrower one, so the text stays readable.
const WIDE = { width: 680, height: 248, x: [56, 166, 276, 386, 480], row: 34, top: 34, r: 10, label: 500, bar: 548, barMax: 90, tag: [12, 40, 26] };
const NARROW = { width: 400, height: 230, x: [20, 78, 136, 194, 244], row: 30, top: 30, r: 8, label: 256, bar: 304, barMax: 54, tag: [10, 30, 22] };
const narrowQuery = '(max-width: 560px)';

function useNarrow() {
  return useSyncExternalStore(
    (listener) => {
      const query = window.matchMedia(narrowQuery);
      query.addEventListener('change', listener);
      return () => query.removeEventListener('change', listener);
    },
    () => window.matchMedia(narrowQuery).matches
  );
}

/** The weights between two columns: a strength of 0.1 to 1 per line. */
const WEIGHTS = SIZES.slice(1).map((size, column) =>
  Array.from({ length: SIZES[column] }, () => Array.from({ length: size }, () => 0.1 + next() * 0.9)));

const FEATURE = { column: 2, row: 2 };
const OUTPUTS = ['8', 'eight', '6', 'six'];

/** How strongly every point lights up, for the sentence as it is and with "spider" swapped for "ant". */
const ACTIVATIONS = {
  spider: [EMBEDDINGS.at(-1), [0.3, 0.8, 0.15, 0.6, 0.2, 0.7], [0.2, 0.45, 1, 0.1, 0.7, 0.3], [0.5, 0.1, 0.3, 0.9, 0.2, 0.6]],
  ant: [EMBEDDINGS.at(-1), [0.3, 0.8, 0.15, 0.6, 0.2, 0.7], [0.2, 0.45, 1, 0.1, 0.7, 0.3], [0.4, 0.85, 0.3, 0.1, 0.6, 0.2]]
};
const PROBABILITIES = { spider: [0.68, 0.17, 0.09, 0.03], ant: [0.06, 0.02, 0.7, 0.17] };

const STEPS = [
  {
    label: ['Tokens', 'Tokens'],
    text: [
      <>The model doesn&apos;t read letters. It splits the sentence into <strong>tokens</strong> and turns each one into a list of numbers: an <strong>embedding</strong>.</>,
      <>Het model leest geen letters. Het knipt de zin in <strong>tokens</strong> en maakt van elk token een rij getallen: een <strong>embedding</strong>.</>
    ]
  },
  {
    label: ['Weights', 'Gewichten'],
    text: [
      <>Those numbers flow through <strong>layers</strong>. Every line is a <strong>weight</strong>, learned in training, that decides how much one value counts in the next.</>,
      <>Die getallen stromen door <strong>lagen</strong>. Elke lijn is een <strong>gewicht</strong>, geleerd tijdens de training, dat bepaalt hoe zwaar een waarde meetelt in de volgende.</>
    ]
  },
  {
    label: ['Activations', 'Activaties'],
    text: [
      <>Each layer computes new values: <strong>activations</strong>. Which ones light up depends on the sentence and the weights.</>,
      <>Elke laag berekent nieuwe waarden: <strong>activaties</strong>. Welke oplichten, hangt af van de zin en de gewichten.</>
    ]
  },
  {
    label: ['Prediction', 'Voorspelling'],
    text: [
      <>The last layer gives every possible next token a <strong>probability</strong>. &ldquo;8&rdquo; wins, and the model starts over for the token after it.</>,
      <>De laatste laag geeft elk mogelijk volgend token een <strong>kans</strong>. &ldquo;8&rdquo; wint, en het model begint opnieuw voor het token daarna.</>
    ]
  },
  {
    label: ['Features', 'Features'],
    text: [
      <>Some activations stand for a concept: a <strong>feature</strong>. One lights up for &ldquo;spider&rdquo;, although that word isn&apos;t in the sentence.</>,
      <>Sommige activaties staan voor een begrip: een <strong>feature</strong>. Eén licht op voor &ldquo;spider&rdquo; (spin), hoewel dat woord niet in de zin staat.</>
    ],
    swapped: [
      <>Swapped for &ldquo;ant&rdquo;, the answer becomes 6: the model really uses the feature.</>,
      <>Verwisseld voor &ldquo;ant&rdquo; (mier) wordt het antwoord 6: het model gebruikt de feature echt.</>
    ]
  }
];

const percent = (p) => `${Math.round(p * 100)}%`;

export default function ExplainedPage() {
  const t = useT();
  useDocumentTitle(t('Inside a language model', 'In een taalmodel'));
  const [step, setStep] = useState(0);
  const [concept, setConcept] = useState('spider');
  const titleId = useId();
  const current = STEPS[step];
  const swapped = step === 4 && concept === 'ant';
  const answer = OUTPUTS[PROBABILITIES[concept].indexOf(Math.max(...PROBABILITIES[concept]))];

  function go(to) {
    setStep(to);
    if (to !== 4) setConcept('spider');
  }

  return (
    <main className="page-content explained-page">
      <h1>{t('Inside a language model', 'In een taalmodel')}</h1>
      <p className="page-intro">
        {t('One sentence, followed through a model step by step.', 'Eén zin, stap voor stap door een model gevolgd.')}
      </p>

      <section className="explained" aria-labelledby={titleId}>
        <ol className="explained__steps">
          {STEPS.map((item, index) => (
            <li key={item.label[0]}>
              <button
                type="button"
                className="explained__step"
                aria-current={index === step ? 'step' : undefined}
                onClick={() => go(index)}
              >
                <span aria-hidden="true">{index + 1}</span> {t(...item.label)}
              </button>
            </li>
          ))}
        </ol>

        <h2 id={titleId} className="is-visually-hidden">{t(...current.label)}</h2>
        <p className="explained__text" aria-live="polite">
          {t(...current.text)}
          {swapped && <> {t(...current.swapped)}</>}
        </p>

        <Sentence step={step} answer={answer} />
        <Network step={step} concept={concept} />

        <div className="explained__actions">
          {step > 0 && (
            <button type="button" className="button button--secondary" onClick={() => go(step - 1)}>
              {t('Back', 'Terug')}
            </button>
          )}
          {step === 4 && (
            <button
              type="button"
              className="button button--secondary"
              aria-pressed={concept === 'ant'}
              onClick={() => setConcept(concept === 'ant' ? 'spider' : 'ant')}
            >
              {concept === 'ant' ? t('Undo', 'Herstel') : t('Swap → ant', 'Wissel → ant')}
            </button>
          )}
          {step < 4 && (
            <button type="button" className="button" onClick={() => go(step + 1)}>
              {t('Next', 'Volgende')}
            </button>
          )}
        </div>
      </section>

      <p className="explained__note">
        {t(
          'Simplified: a real model has dozens of layers and billions of weights, and a concept like "spider" is spread over many values. The swap repeats an experiment by Anthropic (2026).',
          'Vereenvoudigd: een echt model heeft tientallen lagen en miljarden gewichten, en een begrip als "spider" is over veel waarden verspreid. De wissel herhaalt een experiment van Anthropic (2026).'
        )}
      </p>
    </main>
  );
}

/** The sentence as tokens; in the first step each with its embedding, from the prediction on with the answer after it. */
function Sentence({ step, answer }) {
  const t = useT();
  return (
    <div className="explained__sentence" lang="en">
      {SENTENCE.map((token, index) => (
        <span key={index} className={`explained__token${index === SENTENCE.length - 1 ? ' is-last' : ''}`}>
          {token}
          {step === 0 && (
            <span className="explained__embedding" aria-hidden="true">
              {EMBEDDINGS[index].map((value, cell) => (
                <span key={cell} style={{ '--value': value.toFixed(2) }} />
              ))}
            </span>
          )}
        </span>
      ))}
      {step >= 3 && (
        <span className="explained__token is-answer">
          {answer}
          <span className="is-visually-hidden">{t(' (the predicted token)', ' (het voorspelde token)')}</span>
        </span>
      )}
    </div>
  );
}

/** The toy network. What it shows grows with the steps: the input, the weights, the activations, the output, a feature. */
function Network({ step, concept }) {
  const t = useT();
  const active = ACTIVATIONS[concept];
  const probabilities = PROBABILITIES[concept];
  const lit = step >= 2;
  const describe = [
    t('The embedding of the last token enters the network.', 'De embedding van het laatste token gaat het netwerk in.'),
    t('Three layers, connected by lines: the weights.', 'Drie lagen, verbonden door lijnen: de gewichten.'),
    t('The activations light up, layer by layer.', 'De activaties lichten op, laag na laag.'),
    t(`The output: ${OUTPUTS.map((token, i) => `${token} ${percent(probabilities[i])}`).join(', ')}.`,
      `De uitvoer: ${OUTPUTS.map((token, i) => `${token} ${percent(probabilities[i])}`).join(', ')}.`),
    t(`In the second layer the feature "${concept}" is active. The output: ${OUTPUTS.map((token, i) => `${token} ${percent(probabilities[i])}`).join(', ')}.`,
      `In de tweede laag is de feature "${concept}" actief. De uitvoer: ${OUTPUTS.map((token, i) => `${token} ${percent(probabilities[i])}`).join(', ')}.`)
  ][step];

  const value = (column, row) => (column < 4 ? active[column][row] : probabilities[row]);
  const g = useNarrow() ? NARROW : WIDE;
  const X = g.x;
  const yOf = (column, row) => g.top + (6 - SIZES[column]) * g.row / 2 + row * g.row;
  const [tagFrom, tagX, tagY] = g.tag;

  return (
    <svg className={`explained__network is-step-${step}`} viewBox={`0 0 ${g.width} ${g.height}`} role="img" aria-label={describe}>
      {step >= 1 && WEIGHTS.map((matrix, column) => matrix.map((targets, from) => targets.map((weight, to) => (
        <line
          key={`${column}-${from}-${to}`}
          className="explained__weight"
          x1={X[column]} y1={yOf(column, from)} x2={X[column + 1]} y2={yOf(column + 1, to)}
          style={{
            '--weight': (lit ? weight * value(column, from) : weight * 0.5).toFixed(2),
            transitionDelay: lit ? `${column * 0.25}s` : '0s'
          }}
        />
      ))))}

      {SIZES.map((size, column) => Array.from({ length: size }, (_, row) => {
        const shown = column === 0 || step >= 1;
        const feature = step === 4 && column === FEATURE.column && row === FEATURE.row;
        const level = column === 0 ? value(0, row) : lit ? value(column, row) : 0;
        const r = column === 4 ? g.r - 1 : g.r;
        // A disc in the colour of the card under each point, so the lines don't show through a faint one.
        return (
          <g key={`${column}-${row}`}>
            <circle className="explained__backdrop" cx={X[column]} cy={yOf(column, row)} r={r} />
            <circle
              className={`explained__node${feature ? ' is-feature' : ''}${shown ? '' : ' is-hidden'}`}
              cx={X[column]} cy={yOf(column, row)} r={r}
              style={{ '--level': level.toFixed(2), transitionDelay: lit ? `${column * 0.25}s` : '0s' }}
            />
          </g>
        );
      }))}

      {step === 4 && (
        <g className="explained__feature-label">
          <line x1={X[2] + tagFrom} y1={yOf(2, 2)} x2={X[2] + tagX} y2={yOf(2, 2) - tagY} />
          <text x={X[2] + tagX + 4} y={yOf(2, 2) - tagY - 4} lang="en">{concept}</text>
        </g>
      )}

      {step >= 3 && OUTPUTS.map((token, row) => (
        <g key={token} className="explained__output" lang="en">
          <text x={g.label} y={yOf(4, row) + 5}>{token}</text>
          <rect x={g.bar} y={yOf(4, row) - 7} width={Math.max(2, probabilities[row] * g.barMax)} height={14} className="explained__bar" />
          <text x={g.bar + 4 + Math.max(2, probabilities[row] * g.barMax)} y={yOf(4, row) + 5} className="explained__percent">
            {percent(probabilities[row])}
          </text>
        </g>
      ))}

      <g className="explained__axis" aria-hidden="true">
        <text x={X[0]} y={g.height - 4}>{t('input', 'invoer')}</text>
        <text x={X[2]} y={g.height - 4}>{t('layers', 'lagen')}</text>
        <text x={X[4]} y={g.height - 4}>{t('output', 'uitvoer')}</text>
      </g>
    </svg>
  );
}
