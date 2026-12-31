import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { useT } from './language.js';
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

// The quiz has its own file, loaded only when someone opens it. Each map is a file of its own as well
// (quiz/regions.js). /play/us-states, /play/europe and /play/africa; any other name gives "Page not found".
const GeographyQuizPage = lazy(() => import('./pages/GeographyQuizPage.jsx'));

// My Garmin activities: the overview, one activity (with its map and charts), and the editor pages. Loaded only when
// someone opens them, so they don't weigh on the other pages.
const ActivitiesPage = lazy(() => import('./pages/ActivitiesPage.jsx'));
const ActivityPage = lazy(() => import('./pages/ActivityPage.jsx'));
const UploadActivitiesPage = lazy(() => import('./pages/UploadActivitiesPage.jsx'));
const ActivityCorrectionsPage = lazy(() => import('./pages/ActivityCorrectionsPage.jsx'));
const HeartRatePage = lazy(() => import('./pages/HeartRatePage.jsx'));
const PlansPage = lazy(() => import('./pages/PlansPage.jsx'));
// The marathon plan I follow, as a calendar, and the editor page to import one.
const RunningPage = lazy(() => import('./pages/RunningPage.jsx'));
const TrainingPage = lazy(() => import('./pages/TrainingPage.jsx'));
const NewTrainingPlanPage = lazy(() => import('./pages/NewTrainingPlanPage.jsx'));
const TrainingDemoPage = lazy(() => import('./pages/TrainingDemoPage.jsx'));
// The demo: the real running pages on made-up data, inside one layout that keeps the visitor's changes and the tour.
const DemoLayout = lazy(() => import('./pages/DemoLayout.jsx'));
// One sentence followed through a toy language model, with the blog post on interpretability.
const ExplainedPage = lazy(() => import('./pages/ExplainedPage.jsx'));

/** Shown while the file of a page loads. */
function Loading({ quiz = false }) {
  const t = useT();
  return (
    <main className="page-content">
      <p className="load-message is-loading" role="status">
        {quiz ? t('Loading the quiz...', 'De quiz laden...') : t('Loading the page...', 'De pagina laden...')}
      </p>
    </main>
  );
}

const loadingPage = <Loading />;
const loadingQuiz = <Loading quiz />;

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
          path="play/:region"
          element={<Suspense fallback={loadingQuiz}><GeographyQuizPage /></Suspense>}
        />
        <Route
          path="activities"
          element={<Suspense fallback={loadingPage}><ActivitiesPage /></Suspense>}
        />
        <Route
          path="activities/:activityId"
          element={<Suspense fallback={loadingPage}><ActivityPage /></Suspense>}
        />
        <Route
          path="activities/upload"
          element={<Suspense fallback={loadingPage}><UploadActivitiesPage /></Suspense>}
        />
        <Route
          path="activities/corrections"
          element={<Suspense fallback={loadingPage}><ActivityCorrectionsPage /></Suspense>}
        />
        <Route
          path="activities/heart-rate"
          element={<Suspense fallback={loadingPage}><HeartRatePage /></Suspense>}
        />
        {/* "Try it" on the running project (its address is in the database): the running page, for everyone. */}
        <Route path="try/training" element={<Navigate to="/running" replace />} />
        <Route
          path="running"
          element={<Suspense fallback={loadingPage}><RunningPage /></Suspense>}
        />
        <Route
          path="training"
          element={<Suspense fallback={loadingPage}><TrainingPage /></Suspense>}
        />
        <Route
          path="training/plans"
          element={<Suspense fallback={loadingPage}><PlansPage /></Suspense>}
        />
        <Route path="training/demo" element={<Suspense fallback={loadingPage}><DemoLayout /></Suspense>}>
          <Route index element={<Suspense fallback={loadingPage}><TrainingDemoPage /></Suspense>} />
          <Route path="activities" element={<Suspense fallback={loadingPage}><ActivitiesPage /></Suspense>} />
          <Route path="activities/:activityId" element={<Suspense fallback={loadingPage}><ActivityPage /></Suspense>} />
          <Route path="plans" element={<Suspense fallback={loadingPage}><PlansPage /></Suspense>} />
          {/* The upload moved onto the activities page; an old link still lands there. */}
          <Route path="upload" element={<Navigate to="/training/demo/activities" replace />} />
        </Route>
        <Route
          path="training/new"
          element={<Suspense fallback={loadingPage}><NewTrainingPlanPage /></Suspense>}
        />
        <Route path="explained" element={<Suspense fallback={loadingPage}><ExplainedPage /></Suspense>} />
        <Route path="contact" element={<ContactPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
