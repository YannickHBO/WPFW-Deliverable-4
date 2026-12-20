import { formatDate, formatTime } from '../format.js';
import CommitLink from './CommitLink.jsx';

/** Date and time of a post. The first posts are commits and also link to the commit on GitHub. */
export default function BlogDate({ post }) {
  return (
    <p className="blog-date">
      <time dateTime={post.publishedDate}>
        {formatDate(post.publishedDate)} <span className="blog-date__time">{formatTime(post.publishedDate)}</span>
      </time>
      <CommitLink post={post} />
    </p>
  );
}
