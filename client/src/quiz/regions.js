// The maps of the geography quiz. The slug is in the address (/play/europe) and in the API (/api/quiz/europe/...),
// which knows the same maps and counts (PortfolioApi/Quiz/QuizRules.cs). Each map is its own file of 50 to 110 kB,
// loaded only when someone picks that map.

/**
 * @typedef {{slug:string, name:string, mapLabel:string, unit:string, units:string, count:number, start:string,
 *   circleHint:string, credit:{name:string, url:string}, load:() => Promise<object>}} Region
 * start: where the keyboard cursor begins, a state or country in the middle of the map. circleHint: a line of How to
 * play about the circles for very small states or countries.
 * @type {Region[]}
 */
export const regions = [
  {
    slug: 'us-states',
    name: 'US states',
    mapLabel: 'Map of the United States',
    unit: 'state',
    units: 'states',
    count: 50,
    start: 'KS',
    circleHint: 'Small north-eastern states also have a circle on the right.',
    credit: { name: 'Wikimedia', url: 'https://commons.wikimedia.org/wiki/File:Blank_US_Map_(states_only).svg' },
    load: () => import('./usStatesMap.js')
  },
  {
    slug: 'europe',
    name: 'Europe',
    mapLabel: 'Map of Europe',
    unit: 'country',
    units: 'countries',
    count: 50,
    start: 'CZ',
    circleHint: 'The smallest countries also have a circle in the sea.',
    credit: { name: 'Natural Earth', url: 'https://www.naturalearthdata.com/' },
    load: () => import('./europeMap.js')
  },
  {
    slug: 'africa',
    name: 'Africa',
    mapLabel: 'Map of Africa',
    unit: 'country',
    units: 'countries',
    count: 54,
    start: 'CF',
    circleHint: 'The smallest countries also have a circle in the sea.',
    credit: { name: 'Natural Earth', url: 'https://www.naturalearthdata.com/' },
    load: () => import('./africaMap.js')
  }
];

export const regionBySlug = Object.fromEntries(regions.map((region) => [region.slug, region]));
