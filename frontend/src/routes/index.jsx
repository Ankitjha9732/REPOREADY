import { lazy, Suspense } from 'react';
import { createBrowserRouter } from 'react-router-dom';
import { AppLayout } from '../layouts/AppLayout';
import { ProtectedRoute } from '../components/ProtectedRoute';
import { PageLoader } from '../components/ui';

const LandingPage = lazy(() => import('../pages/landing/LandingPage.jsx'));
const LoginPage = lazy(() => import('../pages/login/LoginPage'));
const Dashboard = lazy(() => import('../pages/dashboard/Dashboard'));
const RepositoryListPage = lazy(() => import('../pages/repositories/RepositoryListPage'));
const RepositoryAnalysisPage = lazy(() => import('../pages/analysis/RepositoryAnalysisPage'));
const ProjectXRayPage = lazy(() => import('../pages/xray/ProjectXRayPage'));
const InterviewPage = lazy(() => import('../pages/interview/InterviewPage'));
const PreparationPage = lazy(() => import('../pages/preparation/PreparationPage'));
const AnalysesPage = lazy(() => import('../pages/analyses/AnalysesPage'));
const NotFoundPage = lazy(() => import('../pages/errors/NotFoundPage'));

function LazyRoute({ children }) {
  return <Suspense fallback={<PageLoader label="Loading&hellip;" />}>{children}</Suspense>;
}

export const router = createBrowserRouter([
  {
    path: '/',
    element: (
      <LazyRoute>
        <LandingPage />
      </LazyRoute>
    ),
  },
  {
    path: '/login',
    element: (
      <LazyRoute>
        <LoginPage />
      </LazyRoute>
    ),
  },
  {
    element: (
      <ProtectedRoute>
        <AppLayout />
      </ProtectedRoute>
    ),
    children: [
      {
        path: '/dashboard',
        element: (
          <LazyRoute>
            <Dashboard />
          </LazyRoute>
        ),
      },
      {
        path: '/repositories',
        element: (
          <LazyRoute>
            <RepositoryListPage />
          </LazyRoute>
        ),
      },
      {
        path: '/analyses',
        element: (
          <LazyRoute>
            <AnalysesPage />
          </LazyRoute>
        ),
      },
      {
        path: '/repository/:id/analyze',
        element: (
          <LazyRoute>
            <RepositoryAnalysisPage />
          </LazyRoute>
        ),
      },
      {
        path: '/repository/:id/xray',
        element: (
          <LazyRoute>
            <ProjectXRayPage />
          </LazyRoute>
        ),
      },
      {
        path: '/repository/:id/defend',
        element: (
          <LazyRoute>
            <InterviewPage />
          </LazyRoute>
        ),
      },
      {
        path: '/repository/:id/prepare',
        element: (
          <LazyRoute>
            <PreparationPage />
          </LazyRoute>
        ),
      },
    ],
  },
  {
    path: '*',
    element: (
      <LazyRoute>
        <NotFoundPage />
      </LazyRoute>
    ),
  },
]);