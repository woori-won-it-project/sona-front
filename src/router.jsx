import { createBrowserRouter, replace } from 'react-router';
import AppLayout from '@/components/layout/AppLayout';
import HomePage from '@/pages/HomePage';
import NotFoundPage from '@/pages/NotFoundPage';
import LoginPage from '@/pages/LoginPage';
import DocumentRegistrationPage from '@/pages/DocumentRegistrationPage';
import QuestionSelectionPage from '@/pages/QuestionSelectionPage';
import PersonaConfigurationPage from '@/pages/PersonaConfigurationPage';

export const router = createBrowserRouter([
  { path: '/', loader: () => replace('/login') },
  { path: '/login', element: <LoginPage /> },
  { path: '/documents', element: <DocumentRegistrationPage /> },
  { path: '/documents/:reviewId', element: <DocumentRegistrationPage /> },
  { path: '/questions/:reviewId', element: <QuestionSelectionPage /> },
  { path: '/personas/:reviewId', element: <PersonaConfigurationPage /> },
  {
    path: '/reviews/:reviewId/experiments/:experimentId/rerun/:documentVersion/:mode?',
    lazy: async () => ({ Component: (await import('@/pages/ReExperimentPage')).default }),
    hydrateFallbackElement: <p role="status">재실험 화면을 불러오고 있어요.</p>,
  },
  {
    path: '/reviews/:reviewId/experiments/:experimentId/revision/:questionId?',
    lazy: async () => ({ Component: (await import('@/pages/DocumentRevisionPage')).default }),
    hydrateFallbackElement: (
      <p className="p-6 text-[#52647a]" role="status">
        설명문 수정 화면을 불러오고 있어요.
      </p>
    ),
  },
  {
    element: <AppLayout />,
    children: [
      { path: '/health', element: <HomePage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
