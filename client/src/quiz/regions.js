// The maps of the geography quiz. The slug is in the address (/play/europe) and in the API (/api/quiz/europe/...),
// which knows the same maps and counts (PortfolioApi/Quiz/QuizRules.cs). Each map is its own file of 50 to 110 kB,
// loaded only when someone picks that map.

/**
 * @typedef {[string, string]} Text a text in English and in Dutch, for t(...text) (language.js)
 * @typedef {{slug:string, name:Text, mapLabel:Text, unit:Text, units:Text, count:number, start:string, countries:boolean,
 *   clickHint:Text, circleHint:Text, credit:{name:string, url:string}, load:() => Promise<object>}} Region
 * start: where the keyboard cursor begins, a state or country in the middle of the map. countries: the codes are
 * country codes, so the browser knows their Dutch names (quizHelpers.js); the names of US states stay English.
 * clickHint and circleHint: lines of How to play, the second about the circles for very small states or countries.
 * @type {Region[]}
 */
export const regions = [
  {
    slug: 'us-states',
    name: ['US states', 'Amerikaanse staten'],
    mapLabel: ['Map of the United States', 'Kaart van de Verenigde Staten'],
    unit: ['state', 'staat'],
    units: ['states', 'staten'],
    count: 50,
    start: 'KS',
    countries: false,
    clickHint: ['Click the named state. One try per state.', 'Klik op de genoemde staat. Eén poging per staat.'],
    circleHint: [
      'Small north-eastern states also have a circle on the right.',
      'Kleine staten in het noordoosten hebben ook een cirkel aan de rechterkant.'
    ],
    credit: { name: 'Wikimedia', url: 'https://commons.wikimedia.org/wiki/File:Blank_US_Map_(states_only).svg' },
    load: () => import('./usStatesMap.js')
  },
  {
    slug: 'europe',
    name: ['Europe', 'Europa'],
    mapLabel: ['Map of Europe', 'Kaart van Europa'],
    unit: ['country', 'land'],
    units: ['countries', 'landen'],
    count: 50,
    start: 'CZ',
    countries: true,
    clickHint: ['Click the named country. One try per country.', 'Klik op het genoemde land. Eén poging per land.'],
    circleHint: ['The smallest countries also have a circle in the sea.', 'De kleinste landen hebben ook een cirkel in de zee.'],
    credit: { name: 'Natural Earth', url: 'https://www.naturalearthdata.com/' },
    load: () => import('./europeMap.js')
  },
  {
    slug: 'africa',
    name: ['Africa', 'Afrika'],
    mapLabel: ['Map of Africa', 'Kaart van Afrika'],
    unit: ['country', 'land'],
    units: ['countries', 'landen'],
    count: 54,
    start: 'CF',
    countries: true,
    clickHint: ['Click the named country. One try per country.', 'Klik op het genoemde land. Eén poging per land.'],
    circleHint: ['The smallest countries also have a circle in the sea.', 'De kleinste landen hebben ook een cirkel in de zee.'],
    credit: { name: 'Natural Earth', url: 'https://www.naturalearthdata.com/' },
    load: () => import('./africaMap.js')
  }
];

export const regionBySlug = Object.fromEntries(regions.map((region) => [region.slug, region]));
