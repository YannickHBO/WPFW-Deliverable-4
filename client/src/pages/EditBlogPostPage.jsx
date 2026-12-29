import { useParams } from 'react-router-dom';
import { getBlogPost, updateBlogPost } from '../api/blogPosts.js';
import EditorOnly from '../auth/EditorOnly.jsx';
import BlogPostForm from '../components/BlogPostForm.jsx';
import LoadMessage from '../components/LoadMessage.jsx';
import { useGoWithNotice } from '../components/Notice.jsx';
import useApiData from '../hooks/useApiData.js';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import { both, inLanguage, useT } from '../language.js';

/** /blog/:postId/edit */
export default function EditBlogPostPage() {
  const t = useT();
  useDocumentTitle(t('Edit blog post', 'Blogpost bewerken'));
  const { postId } = useParams();
  const { data: post, status, reload } = useApiData(getBlogPost, postId);
  const goTo = useGoWithNotice();

  async function savePost(values) {
    const saved = await updateBlogPost(postId, values);
    const { title } = inLanguage(saved);
    goTo(`/blog/${postId}`, both(`The post "${title}" has been saved.`, `De post "${title}" is opgeslagen.`));
  }

  return (
    <main className="page-content form-page">
      <h1>{t('Edit blog post', 'Blogpost bewerken')}</h1>
      <EditorOnly>
        <LoadMessage status={status} what="blog post" whatNl="de blogpost" onRetry={reload} />
        {status === 'success' && <BlogPostForm post={post} onSave={savePost} cancelTo={`/blog/${postId}`} />}
      </EditorOnly>
    </main>
  );
}
