import { Link } from 'react-router-dom';
import { introduction } from '../format.js';
import { inLanguage, useLanguage, useT } from '../language.js';
import BlogDate from './BlogDate.jsx';
import BlogGallery from './BlogGallery.jsx';

/** One post in the list. Of a long post only the introduction is here, with a link to the whole text. */
export default function BlogEntry({ post: apiPost }) {
  const t = useT();
  const post = inLanguage(apiPost, useLanguage());
  const intro = introduction(post.text);

  return (
    <article className="blog-entry">
      <BlogDate post={post} />
      <div className="blog-entry__body">
        <h2 lang={post.titleLang}>
          <Link to={`/blog/${post.id}`}>{post.title}</Link>
        </h2>
        <p className="blog-entry__text" lang={post.textLang}>{intro}</p>
        {intro !== post.text && (
          <p>
            <Link to={`/blog/${post.id}`} className="text-link">
              {t('Read the full story', 'Lees het hele verhaal')}
              <span className="is-visually-hidden">: <span lang={post.titleLang}>{post.title}</span></span>
            </Link>
          </p>
        )}
        <BlogGallery images={post.images} title={post.title} />
      </div>
    </article>
  );
}
