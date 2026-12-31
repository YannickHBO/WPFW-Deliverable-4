import { Link } from 'react-router-dom';

/*
 * Addresses in a plain text as links: full https addresses, and paths on this site ("/explained") at the start of a
 * line or after a space or an opening bracket, so "km/h" or "1/2" stay text. A dot, comma or bracket at the end
 * belongs to the sentence, not to the address. A path stays in the site; an https address opens in a new tab, like the
 * other links to outside the site.
 */
const ADDRESS = /https:\/\/[^\s<>]+|(?<=^|[\s(])\/[a-z0-9][\w\-./?=&#%]*/gim;
const TRAILING = /[.,;:!?)\]]+$/;

export default function LinkedText({ text }) {
  const parts = [];
  let last = 0;
  for (const match of text.matchAll(ADDRESS)) {
    const address = match[0].replace(TRAILING, '');
    parts.push(text.slice(last, match.index));
    parts.push(address.startsWith('/') ? (
      <Link key={match.index} to={address} className="text-link">{address}</Link>
    ) : (
      <a key={match.index} href={address} className="text-link" target="_blank" rel="noreferrer">{address}</a>
    ));
    last = match.index + address.length;
  }
  parts.push(text.slice(last));
  return parts;
}
