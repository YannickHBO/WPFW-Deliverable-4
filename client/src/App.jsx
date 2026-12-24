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
import TryTrainingPage from './pages/TryTrainingPage.jsx';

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
const TrainingPage = lazy(() => import('./pages/TrainingPage.jsx'));
const NewTrainingPlanPage = lazy(() => import('./pages/NewTrainingPlanPage.jsx'));
const TrainingDemoPage = lazy(() => import('./pages/TrainingDemoPage.jsx'));
// The demo's other pages: the real ones on made-up data.
const DemoActivitiesPage = lazy(() => import('./pages/DemoPages.jsx').then((m) => ({ default: m.DemoActivitiesPage })));
const DemoActivityPage = lazy(() => import('./pages/DemoPages.jsx').then((m) => ({ default: m.DemoActivityPage })));
const DemoPlansPage = lazy(() => import('./pages/DemoPages.jsx').then((m) => ({ default: m.DemoPlansPage })));

const loadingPage = (
  <main className="page-content">
    <p className="load-message is-loading" role="status">Loading the page...</p>
  </main>
);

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
        <Route path="try/training" element={<TryTrainingPage />} />
        <Route
          path="training"
          element={<Suspense fallback={loadingPage}><TrainingPage /></Suspense>}
        />
        <Route
          path="training/plans"
          element={<Suspense fallback={loadingPage}><PlansPage /></Suspense>}
        />
        <Route
          path="training/demo"
          element={<Suspense fallback={loadingPage}><TrainingDemoPage /></Suspense>}
        />
        <Route
          path="training/demo/activities"
          element={<Suspense fallback={loadingPage}><DemoActivitiesPage /></Suspense>}
        />
        <Route
          path="training/demo/activities/:activityId"
          element={<Suspense fallback={loadingPage}><DemoActivityPage /></Suspense>}
        />
        <Route
          path="training/demo/plans"
          element={<Suspense fallback={loadingPage}><DemoPlansPage /></Suspense>}
        />
        <Route
          path="training/new"
          element={<Suspense fallback={loadingPage}><NewTrainingPlanPage /></Suspense>}
        />
        <Route path="contact" element={<ContactPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
