import { createBlogPost } from '../api/blogPosts.js';
import EditorOnly from '../auth/EditorOnly.jsx';
import BlogPostForm from '../components/BlogPostForm.jsx';
import { useGoWithNotice } from '../components/Notice.jsx';
import useDocumentTitle from '../hooks/useDocumentTitle.js';

/** /blog/new */
export default function NewBlogPostPage() {
  useDocumentTitle('Add blog post');
  const goTo = useGoWithNotice();

  async function savePost(values) {
    const created = await createBlogPost(values);
    goTo(`/blog/${created.id}`, `The post "${created.title}" has been added.`);
  }

  return (
    <main className="page-content form-page">
      <h1>Add blog post</h1>
      <EditorOnly>
        <BlogPostForm onSave={savePost} cancelTo="/blog" />
      </EditorOnly>
    </main>
  );
}
