import { Link } from 'react-router-dom';
import { formatDate } from '../format.js';
import CommitLink from './CommitLink.jsx';
import MoreAbout from './MoreAbout.jsx';

/** The posts that were made from a commit: short, so they share one block that stays closed until it is opened. */
export default function CommitPosts({ posts }) {
  return (
    <div className="commit-posts">
      <MoreAbout label={`The first ${posts.length} commits of this site`}>
        <p>What I commit these days is in the GitHub activity on the home page.</p>
        <ul>
          {posts.map((post) => (
            <li key={post.id}>
              <p className="commit-posts__meta">
                <Link to={`/blog/${post.id}`} className="text-link">{post.title}</Link>
                <time dateTime={post.publishedDate}>{formatDate(post.publishedDate)}</time>
                <CommitLink post={post} />
              </p>
              <p>{post.content}</p>
            </li>
          ))}
        </ul>
      </MoreAbout>
    </div>
  );
}
