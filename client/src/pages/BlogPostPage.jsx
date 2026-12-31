import { Link, useParams } from 'react-router-dom';
import { deleteBlogPost, getBlogPost } from '../api/blogPosts.js';
import { useAuth } from '../auth/AuthContext.jsx';
import BlogDate from '../components/BlogDate.jsx';
import BlogGallery from '../components/BlogGallery.jsx';
import ConfirmDelete from '../components/ConfirmDelete.jsx';
import LinkedText from '../components/LinkedText.jsx';
import LoadMessage from '../components/LoadMessage.jsx';
import { useGoWithNotice } from '../components/Notice.jsx';
import useApiData from '../hooks/useApiData.js';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import { both, inLanguage, useLanguage, useT } from '../language.js';

/** /blog/:postId: one post on its own address, with Edit and Delete for an Editor or Admin. */
export default function BlogPostPage() {
  const { postId } = useParams();
  const t = useT();
  const language = useLanguage();
  const { data, status, reload } = useApiData(getBlogPost, postId);
  const post = status === 'success' ? inLanguage(data, language) : null;
  useDocumentTitle(post ? post.title : t('Blog post', 'Blogpost'));
  const { canEdit } = useAuth();
  const goTo = useGoWithNotice();

  async function removePost() {
    await deleteBlogPost(post.id);
    goTo('/blog', both(`The post "${post.title}" has been deleted.`, `De post "${post.title}" is verwijderd.`));
  }

  return (
    <main className="page-content detail-page">
      {status === 'success' ? (
        <article>
          <h1 lang={post.titleLang}>{post.title}</h1>
          <BlogDate post={post} />
          <p className="detail-page__text" lang={post.textLang}><LinkedText text={post.text} /></p>
          <BlogGallery images={post.images} title={post.title} />
          {canEdit && (
            <div className="actions">
              <Link to={`/blog/${post.id}/edit`} className="button">{t('Edit', 'Bewerken')}</Link>
              <ConfirmDelete what={t(`the post "${post.title}"`, `de post "${post.title}"`)} onDelete={removePost} />
            </div>
          )}
        </article>
      ) : (
        <>
          <h1>{t('Blog post', 'Blogpost')}</h1>
          <LoadMessage status={status} what="blog post" whatNl="de blogpost" onRetry={reload} />
        </>
      )}
      <p className="detail-page__back">
        <Link to="/blog" className="text-link">{t('Back to all posts', 'Terug naar alle posts')}</Link>
      </p>
    </main>
  );
}
