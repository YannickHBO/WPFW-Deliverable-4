import { formatDate, formatTime } from '../format.js';

/** Date and time of a post. The first posts are commits and also link to the commit on GitHub. */
export default function BlogDate({ post }) {
  return (
    <p className="blog-date">
      <time dateTime={post.publishedDate}>
        {formatDate(post.publishedDate)} <span className="blog-date__time">{formatTime(post.publishedDate)}</span>
      </time>
      {/* The short SHA (7 characters, like git log --oneline) keeps the link narrow enough for phones. */}
      {post.commitUrl && (
        <a className="badge badge--link blog-commit" href={post.commitUrl} target="_blank" rel="noreferrer"
          title={post.commitSha}>
          commit {post.commitSha.slice(0, 7)} <span aria-hidden="true">↗</span>
          <span className="is-visually-hidden">: view on GitHub (opens in a new tab)</span>
        </a>
      )}
    </p>
  );
}
