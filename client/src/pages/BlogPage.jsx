import { Link } from 'react-router-dom';
import { getBlogPosts } from '../api/blogPosts.js';
import { useAuth } from '../auth/AuthContext.jsx';
import BlogEntry from '../components/BlogEntry.jsx';
import CommitPosts from '../components/CommitPosts.jsx';
import LoadMessage from '../components/LoadMessage.jsx';
import useApiData from '../hooks/useApiData.js';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import { useT } from '../language.js';

export default function BlogPage() {
  const t = useT();
  useDocumentTitle('Blog');
  const { data: posts, status, reload } = useApiData(getBlogPosts);
  const { canEdit } = useAuth();

  return (
    <main className="page-content blog-page">
      <h1>Blog</h1>
      <p className="page-intro">{t('Life updates from away from the keyboard.', 'Updates uit mijn leven, weg van het toetsenbord.')}</p>
      {canEdit && (
        <p className="blog-page__add">
          <Link to="/blog/new" className="button">{t('Add post', 'Post toevoegen')}</Link>
        </p>
      )}
      <LoadMessage status={status} what="blog posts" whatNl="de blogposts" onRetry={reload} />
      {status === 'success' && <BlogFeed posts={posts} />}
    </main>
  );
}

/** The written posts, with the first commits of this site (posts with a commitSha) together below them. */
function BlogFeed({ posts }) {
  const commits = posts.filter((post) => post.commitSha);

  return (
    <div className="blog-feed">
      {posts.filter((post) => !post.commitSha).map((post) => (
        <BlogEntry key={post.id} post={post} />
      ))}
      {commits.length > 0 && <CommitPosts posts={commits} />}
    </div>
  );
}
