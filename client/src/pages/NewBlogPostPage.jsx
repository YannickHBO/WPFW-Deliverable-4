import { createBlogPost } from '../api/blogPosts.js';
import EditorOnly from '../auth/EditorOnly.jsx';
import BlogPostForm from '../components/BlogPostForm.jsx';
import { useGoWithNotice } from '../components/Notice.jsx';
import useDocumentTitle from '../hooks/useDocumentTitle.js';
import { both, inLanguage, useT } from '../language.js';

/** /blog/new */
export default function NewBlogPostPage() {
  const t = useT();
  useDocumentTitle(t('Add blog post', 'Blogpost toevoegen'));
  const goTo = useGoWithNotice();

  async function savePost(values) {
    const created = await createBlogPost(values);
    const { title } = inLanguage(created);
    goTo(`/blog/${created.id}`, both(`The post "${title}" has been added.`, `De post "${title}" is toegevoegd.`));
  }

  return (
    <main className="page-content form-page">
      <h1>{t('Add blog post', 'Blogpost toevoegen')}</h1>
      <EditorOnly>
        <BlogPostForm onSave={savePost} cancelTo="/blog" />
      </EditorOnly>
    </main>
  );
}
