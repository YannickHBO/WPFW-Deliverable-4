import { Link } from 'react-router-dom';
import { formatDate } from '../format.js';
import { inLanguage, useLanguage, useT } from '../language.js';
import CommitLink from './CommitLink.jsx';
import MoreAbout from './MoreAbout.jsx';

/**
 * The posts that were made from a commit: short, so they share one block that stays closed until it is opened. They
 * are the commit messages as I wrote them, so they have no Dutch version.
 */
export default function CommitPosts({ posts }) {
  const t = useT();
  const language = useLanguage();
  return (
    <div className="commit-posts">
      <MoreAbout label={t(`The first ${posts.length} commits of this site`, `De eerste ${posts.length} commits van deze site`)}>
        <p>
          {t(
            'What I commit these days is in the GitHub activity on the home page.',
            'Wat ik nu commit, staat in de GitHub-activiteit op de homepage.'
          )}
        </p>
        <ul>
          {posts.map((apiPost) => {
            const post = inLanguage(apiPost, language);
            return (
              <li key={post.id}>
                <p className="commit-posts__meta">
                  <Link to={`/blog/${post.id}`} className="text-link" lang={post.titleLang}>{post.title}</Link>
                  <time dateTime={post.publishedDate}>{formatDate(post.publishedDate)}</time>
                  <CommitLink post={post} />
                </p>
                <p lang={post.textLang}>{post.text}</p>
              </li>
            );
          })}
        </ul>
      </MoreAbout>
    </div>
  );
}
