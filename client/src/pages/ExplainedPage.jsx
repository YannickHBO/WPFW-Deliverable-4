import { useState } from 'react';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import { useT } from '../language.js';

/*
 * /explained: one sentence followed through a language model, to go with the blog post on mechanistic
 * interpretability. One pipeline, left to right: the embedding of the last token, three layers, the prediction. Each
 * step lights up its own stage. The numbers are made up; the last step repeats an experiment Anthropic did with Claude
 * in 2026 (A global workspace in language models): a concept that lights up without being written, and the answer
 * that changes when it is swapped.
 */

const SENTENCE = ['The', 'number', 'of', 'legs', 'on', 'the', 'animal', 'that', 'spins', 'webs', 'is'];

/** The embedding of "is": six numbers here, thousands in a real model. */
const EMBEDDING = [0.61, -0.24, 0.93, 0.4, -0.72, 0.18];

/** Three layers of nine activations; in the second, the middle one is the feature. */
const LAYERS = {
  spider: [
    [0.2, 0.7, 0.1, 0.5, 0.3, 0.8, 0.1, 0.4, 0.6],
    [0.3, 0.1, 0.6, 0.2, 1, 0.1, 0.5, 0.2, 0.3],
    [0.6, 0.2, 0.1, 0.1, 0.4, 0.9, 0.3, 0.7, 0.2]
  ],
  ant: [
    [0.2, 0.7, 0.1, 0.5, 0.3, 0.8, 0.1, 0.4, 0.6],
    [0.3, 0.1, 0.6, 0.2, 1, 0.1, 0.5, 0.2, 0.3],
    [0.1, 0.8, 0.3, 0.6, 0.2, 0.1, 0.7, 0.2, 0.4]
  ]
};
const FEATURE = { layer: 1, cell: 4 };
const OUTPUTS = ['8', 'eight', '6', 'six'];
const PROBABILITIES = { spider: [0.68, 0.17, 0.09, 0.03], ant: [0.06, 0.02, 0.7, 0.17] };

const STEPS = [
  {
    label: ['Tokens', 'Tokens'],
    text: [
      <>A model doesn&apos;t read letters or words, but <strong>tokens</strong>: pieces of text. This sentence is eleven tokens.</>,
      <>Een model leest geen letters of woorden, maar <strong>tokens</strong>: stukjes tekst. Deze zin is elf tokens.</>
    ]
  },
  {
    label: ['Embedding', 'Embedding'],
    text: [
      <>Each token becomes a list of numbers: an <strong>embedding</strong>. Here the last one, &ldquo;is&rdquo;, with six numbers; real models use thousands.</>,
      <>Elk token wordt een rij getallen: een <strong>embedding</strong>. Hier de laatste, &ldquo;is&rdquo;, met zes getallen; echte modellen gebruiken er duizenden.</>
    ]
  },
  {
    label: ['Layers', 'Lagen'],
    text: [
      <>The numbers pass through <strong>layers</strong>. Each layer weighs them with its <strong>weights</strong>, learned in training, and passes on new values: <strong>activations</strong>.</>,
      <>De getallen gaan door <strong>lagen</strong>. Elke laag weegt ze met zijn <strong>gewichten</strong>, geleerd tijdens de training, en geeft nieuwe waarden door: <strong>activaties</strong>.</>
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
    label: ['Feature', 'Feature'],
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

const LAST = STEPS.length - 1;
const percent = (p) => `${Math.round(p * 100)}%`;
const number = (n) => (n < 0 ? `−${Math.abs(n).toFixed(2)}` : n.toFixed(2));

export default function ExplainedPage() {
  const t = useT();
  useDocumentTitle(t('Inside a language model', 'In een taalmodel'));
  const [step, setStep] = useState(0);
  const [concept, setConcept] = useState('spider');
  const current = STEPS[step];
  const probabilities = PROBABILITIES[concept];
  const answer = OUTPUTS[probabilities.indexOf(Math.max(...probabilities))];

  function go(to) {
    setStep(to);
    if (to !== LAST) setConcept('spider');
  }

  return (
    <main className="page-content explained-page">
      <h1>{t('Inside a language model', 'In een taalmodel')}</h1>
      <p className="page-intro">
        {t('One sentence, followed through a model step by step.', 'Eén zin, stap voor stap door een model gevolgd.')}
      </p>

      <section className="explained" aria-label={t('Steps', 'Stappen')}>
        <h2 className="explained__title">
          <span className="explained__count">{step + 1}/{STEPS.length}</span> {t(...current.label)}
        </h2>
        <p className="explained__text" aria-live="polite">
          {t(...current.text)}
          {step === LAST && concept === 'ant' && <> {t(...current.swapped)}</>}
        </p>

        <p className={`explained__sentence${step === 0 ? ' is-split' : ''}`} lang="en">
          {SENTENCE.map((token, index) => (
            <span key={index} className={index === SENTENCE.length - 1 ? 'is-last' : undefined}>{token}</span>
          ))}
          {step >= 3 && <strong className="explained__answer">{answer}</strong>}
        </p>

        <Pipeline step={step} concept={concept} />

        <div className="explained__nav">
          <button type="button" className="button button--secondary" onClick={() => go(step - 1)} disabled={step === 0}>
            {t('Back', 'Terug')}
          </button>
          <ol className="explained__dots">
            {STEPS.map((item, index) => (
              <li key={item.label[0]}>
                <button
                  type="button"
                  className="explained__dot"
                  aria-label={`${index + 1}. ${t(...item.label)}`}
                  aria-current={index === step ? 'step' : undefined}
                  onClick={() => go(index)}
                />
              </li>
            ))}
          </ol>
          {step < LAST ? (
            <button type="button" className="button" onClick={() => go(step + 1)}>{t('Next', 'Volgende')}</button>
          ) : (
            <button
              type="button"
              className="button"
              aria-pressed={concept === 'ant'}
              onClick={() => setConcept(concept === 'ant' ? 'spider' : 'ant')}
            >
              {concept === 'ant' ? t('Undo', 'Herstel') : t('Swap → ant', 'Wissel → ant')}
            </button>
          )}
        </div>
      </section>

      <p className="explained__note">
        {t(
          'Simplified: real models have dozens of layers, billions of weights and thousands of numbers per token. The swap repeats an experiment by Anthropic (2026).',
          'Vereenvoudigd: echte modellen hebben tientallen lagen, miljarden gewichten en duizenden getallen per token. De wissel herhaalt een experiment van Anthropic (2026).'
        )}
      </p>
    </main>
  );
}

/** Embedding → layers → prediction. The stage of the step is bright, the others stay as a dim context. */
function Pipeline({ step, concept }) {
  const t = useT();
  const layers = LAYERS[concept];
  const probabilities = PROBABILITIES[concept];
  const lit = step >= 2;
  const active = [step === 1, step === 2 || step === LAST, step >= 3];
  const stage = (index) => `explained__stage${active[index] ? ' is-active' : ''}`;

  return (
    <div className="explained__pipeline">
      <figure className={stage(0)}>
        <ol className="explained__vector" aria-label={t('The embedding of "is"', 'De embedding van "is"')}>
          {EMBEDDING.map((value, index) => <li key={index}>{number(value)}</li>)}
        </ol>
        <figcaption>embedding</figcaption>
      </figure>

      <span className="explained__arrow" aria-hidden="true">→</span>

      <figure className={stage(1)}>
        <div className="explained__layers" aria-hidden="true">
          {layers.map((cells, layer) => (
            <div key={layer} className="explained__grid">
              {cells.map((level, cell) => {
                const feature = step === LAST && layer === FEATURE.layer && cell === FEATURE.cell;
                return (
                  <span
                    key={cell}
                    className={`explained__cell${feature ? ' is-feature' : ''}${lit && level >= 0.5 ? ' is-high' : ''}`}
                    style={{ '--level': lit ? level : 0, transitionDelay: lit ? `${layer * 0.3}s` : '0s' }}
                  />
                );
              })}
            </div>
          ))}
        </div>
        <figcaption>
          {step === LAST ? <span className="explained__feature" lang="en">{concept}</span> : t('layers', 'lagen')}
        </figcaption>
        <p className="is-visually-hidden">
          {lit ? t('Three layers; the activations light up one layer after another.', 'Drie lagen; de activaties lichten laag na laag op.')
            : t('Three layers, not active yet.', 'Drie lagen, nog niet actief.')}
          {step === LAST && t(` In the second layer the feature "${concept}" is active.`, ` In de tweede laag is de feature "${concept}" actief.`)}
        </p>
      </figure>

      <span className="explained__arrow" aria-hidden="true">→</span>

      <figure className={stage(2)}>
        <ul className="explained__prediction" lang="en">
          {OUTPUTS.map((token, index) => (
            <li key={token}>
              <span className="explained__token">{token}</span>
              <span className="explained__bar" style={{ '--p': step >= 3 ? probabilities[index] : 0 }} />
              <span className="explained__percent">{step >= 3 ? percent(probabilities[index]) : ''}</span>
            </li>
          ))}
        </ul>
        <figcaption>{t('prediction', 'voorspelling')}</figcaption>
      </figure>
    </div>
  );
}
