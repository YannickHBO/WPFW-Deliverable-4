import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import HomePage from './pages/HomePage.jsx';
import WhoamiPage from './pages/WhoamiPage.jsx';
import BlogPage from './pages/BlogPage.jsx';
import BlogPostPage from './pages/BlogPostPage.jsx';
import ProjectPage from './pages/ProjectPage.jsx';
import ProjectsPage from './pages/ProjectsPage.jsx';
import ContactPage from './pages/ContactPage.jsx';
import EditBlogPostPage from './pages/EditBlogPostPage.jsx';
import EditProjectPage from './pages/EditProjectPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import NewBlogPostPage from './pages/NewBlogPostPage.jsx';
import NewProjectPage from './pages/NewProjectPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';

// The quiz has its own file with the map (about 45 kB), loaded only when someone opens the quiz.
const UsStatesQuizPage = lazy(() => import('./pages/UsStatesQuizPage.jsx'));

const loadingQuiz = (
  <main className="page-content">
    <p className="load-message is-loading" role="status">Loading the quiz...</p>
  </main>
);

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="whoami" element={<WhoamiPage />} />
        <Route path="blog" element={<BlogPage />} />
        <Route path="blog/new" element={<NewBlogPostPage />} />
        <Route path="blog/:postId" element={<BlogPostPage />} />
        <Route path="blog/:postId/edit" element={<EditBlogPostPage />} />
        <Route path="projects" element={<ProjectsPage />} />
        <Route path="projects/new" element={<NewProjectPage />} />
        <Route path="projects/:projectId" element={<ProjectPage />} />
        <Route path="projects/:projectId/edit" element={<EditProjectPage />} />
        <Route
          path="play/us-states"
          element={<Suspense fallback={loadingQuiz}><UsStatesQuizPage /></Suspense>}
        />
        <Route path="contact" element={<ContactPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
