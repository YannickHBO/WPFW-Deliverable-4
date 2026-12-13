import { Link, useParams } from 'react-router-dom';
import { deleteBlogPost, getBlogPost } from '../api/blogPosts.js';
import { useAuth } from '../auth/AuthContext.jsx';
import BlogDate from '../components/BlogDate.jsx';
import BlogGallery from '../components/BlogGallery.jsx';
import ConfirmDelete from '../components/ConfirmDelete.jsx';
import LoadMessage from '../components/LoadMessage.jsx';
import { useGoWithNotice } from '../components/Notice.jsx';
import useApiData from '../hooks/useApiData.js';
import useDocumentTitle from '../hooks/useDocumentTitle.js';

/** /blog/:postId: one post on its own address, with Edit and Delete for an Editor or Admin. */
export default function BlogPostPage() {
  const { postId } = useParams();
  const { data: post, status, reload } = useApiData(getBlogPost, postId);
  useDocumentTitle(status === 'success' ? post.title : 'Blog post');
  const { canEdit } = useAuth();
  const goTo = useGoWithNotice();

  async function removePost() {
    await deleteBlogPost(post.id);
    goTo('/blog', `The post "${post.title}" has been deleted.`);
  }

  return (
    <main className="page-content detail-page">
      {status === 'success' ? (
        <article>
          <h1>{post.title}</h1>
          <BlogDate post={post} />
          <p className="detail-page__text">{post.content}</p>
          <BlogGallery images={post.images} title={post.title} />
          {canEdit && (
            <div className="actions">
              <Link to={`/blog/${post.id}/edit`} className="button">Edit</Link>
              <ConfirmDelete what={`the post "${post.title}"`} onDelete={removePost} />
            </div>
          )}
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
