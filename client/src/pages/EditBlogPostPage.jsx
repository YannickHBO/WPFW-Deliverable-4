import { useParams } from 'react-router-dom';
import { getBlogPost, updateBlogPost } from '../api/blogPosts.js';
import EditorOnly from '../auth/EditorOnly.jsx';
import BlogPostForm from '../components/BlogPostForm.jsx';
import LoadMessage from '../components/LoadMessage.jsx';
import { useGoWithNotice } from '../components/Notice.jsx';
import useApiData from '../hooks/useApiData.js';
import useDocumentTitle from '../hooks/useDocumentTitle.js';

/** /blog/:postId/edit */
export default function EditBlogPostPage() {
  useDocumentTitle('Edit blog post');
  const { postId } = useParams();
  const { data: post, status, reload } = useApiData(getBlogPost, postId);
  const goTo = useGoWithNotice();

  async function savePost(values) {
    const saved = await updateBlogPost(postId, values);
    goTo(`/blog/${postId}`, `The post "${saved.title}" has been saved.`);
  }

  return (
    <main className="page-content form-page">
      <h1>Edit blog post</h1>
      <EditorOnly>
        <LoadMessage status={status} what="blog post" onRetry={reload} />
        {status === 'success' && <BlogPostForm post={post} onSave={savePost} cancelTo={`/blog/${postId}`} />}
      </EditorOnly>
    </main>
  );
}
