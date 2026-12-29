import { useT } from '../language.js';
/** Link to the commit a post was made from. Shows nothing for a written post. */
export default function CommitLink({ post }) {
  const t = useT();
  if (!post.commitUrl) return null;

  // The short SHA (7 characters, like git log --oneline) keeps the link narrow enough for phones.
  return (
    <a className="badge badge--link blog-commit" href={post.commitUrl} target="_blank" rel="noreferrer"
      title={post.commitSha}>
      commit {post.commitSha.slice(0, 7)}<span aria-hidden="true">{'\u00a0'}↗</span>
      <span className="is-visually-hidden">
        {t(': view on GitHub (opens in a new tab)', ': bekijk op GitHub (opent in een nieuw tabblad)')}
      </span>
    </a>
  );
}
