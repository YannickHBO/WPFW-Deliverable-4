import { Link } from 'react-router-dom';
import { getBlogPosts } from '../api/blogPosts.js';
import { useAuth } from '../auth/AuthContext.jsx';
import BlogEntry from '../components/BlogEntry.jsx';
import LoadMessage from '../components/LoadMessage.jsx';
import useApiData from '../hooks/useApiData.js';
import useDocumentTitle from '../hooks/useDocumentTitle.js';

export default function BlogPage() {
  useDocumentTitle('Blog');
  const { data: posts, status, reload } = useApiData(getBlogPosts);
  const { canEdit } = useAuth();

  return (
    <main className="page-content blog-page">
      <h1>Blog</h1>
      <p className="page-intro">
        Life updates from away from the keyboard. The oldest posts are the very first commits of this site; what I
        commit these days is in the GitHub activity on the home page.
      </p>
      {canEdit && (
        <p className="blog-page__add">
          <Link to="/blog/new" className="button">Add post</Link>
        </p>
      )}
      <LoadMessage status={status} what="blog posts" onRetry={reload} />
      {status === 'success' && (
        <div className="blog-feed">
          {posts.map((post) => (
            <BlogEntry key={post.id} post={post} />
          ))}
        </div>
      )}
    </main>
  );
}
