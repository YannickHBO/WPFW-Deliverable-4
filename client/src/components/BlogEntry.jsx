import { Link } from 'react-router-dom';
import BlogDate from './BlogDate.jsx';
import BlogGallery from './BlogGallery.jsx';

/** One post in the list. Posts are short, so the whole text is here; the title links to the post's own page. */
export default function BlogEntry({ post }) {
  return (
    <article className="blog-entry">
      <BlogDate post={post} />
      <div className="blog-entry__body">
        <h2>
          <Link to={`/blog/${post.id}`}>{post.title}</Link>
        </h2>
        <p className="blog-entry__text">{post.content}</p>
        <BlogGallery images={post.images} title={post.title} />
      </div>
    </article>
  );
}
