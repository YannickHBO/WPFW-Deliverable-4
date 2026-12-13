import { Link, useParams } from 'react-router-dom';
import { getBlogPost } from '../api/blogPosts.js';
import BlogDate from '../components/BlogDate.jsx';
import BlogGallery from '../components/BlogGallery.jsx';
import LoadMessage from '../components/LoadMessage.jsx';
import useApiData from '../hooks/useApiData.js';
import useDocumentTitle from '../hooks/useDocumentTitle.js';

/** /blog/:postId: the whole post with all its photos. */
export default function BlogPostPage() {
  const { postId } = useParams();
  const { data: post, status, reload } = useApiData(getBlogPost, postId);
  useDocumentTitle(status === 'success' ? post.title : 'Blog post');

  return (
    <main className="page-content detail-page">
      {status === 'success' ? (
        <article>
          <h1>{post.title}</h1>
          <BlogDate post={post} />
          <p className="detail-page__text">{post.content}</p>
          <BlogGallery images={post.images} title={post.title} />
        </article>
      ) : (
        <>
          <h1>Blog post</h1>
          <LoadMessage status={status} what="blog post" onRetry={reload} />
        </>
      )}
      <p className="detail-page__back">
        <Link to="/blog" className="text-link">Back to all posts</Link>
      </p>
    </main>
  );
}
