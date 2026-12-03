import { createBrowserRouter, replace } from 'react-router';
import AppLayout from '@/components/layout/AppLayout';
import ReviewRoute from '@/components/layout/ReviewRoute';
import HomePage from '@/pages/HomePage';
import NotFoundPage from '@/pages/NotFoundPage';
import LoginPage from '@/pages/LoginPage';
import DocumentRegistrationPage from '@/pages/DocumentRegistrationPage';
import QuestionSelectionPage from '@/pages/QuestionSelectionPage';
import PersonaConfigurationPage from '@/pages/PersonaConfigurationPage';
import ReviewHomePage from '@/pages/ReviewHomePage';
import AnalysisProgressPage from '@/pages/AnalysisProgressPage';
import QuestionApprovalPage from '@/pages/QuestionApprovalPage';
import RequireAnalyzedReview from '@/components/analysis/RequireAnalyzedReview';
import AnalysisReportPage, { AnalysisReportEntryPage } from '@/pages/AnalysisReportPage';
import { analysisPath } from '@/pages/analysisProgressState';
import { approvalRoute } from '@/pages/questionApprovalState';
import { workflowMotionAllowed } from '@/pages/workflowMotion';

const getAnalysisPath = ({ reviewId, search }) => analysisPath(reviewId, search);
const getApprovalPath = ({ reviewId, search }) => approvalRoute(reviewId, search);
export const router = createBrowserRouter([
  ...(import.meta.env.DEV
    ? [
        {
          path: '/design-preview/node-web',
          lazy: async () => ({
            Component: (await import('@/pages/design-preview/node-web/NodeWebPage')).default,
          }),
        },
        {
          path: '/design-preview/walk-card',
          lazy: async () => ({
            Component: (await import('@/pages/design-preview/walk-card/WalkCardPage')).default,
          }),
        },
        {
          path: '/design-preview',
          lazy: async () => ({
            Component: (await import('@/pages/design-preview/DesignPreviewPage')).default,
          }),
        },
        {
          path: '/design-preview/blue-room',
          lazy: async () => ({
            Component: (await import('@/pages/design-preview/blue-room/BlueRoomPage')).default,
          }),
        },
      ]
    : []),
  {
    path: '/',
    hydrateFallbackElement: <p role="status">로그인 화면을 불러오고 있어요.</p>,
    loader: ({ request }) =>
      replace(
        import.meta.env.DEV && new URL(request.url).searchParams.get('mock') === '1'
          ? '/login?mock=1'
          : '/login',
      ),
  },
  {
    path: '/login',
    ...(import.meta.env.DEV
      ? {
          hydrateFallbackElement: <p role="status">로그인 화면을 불러오고 있어요.</p>,
          async loader({ request }) {
            if (new URL(request.url).searchParams.get('mock') === '1') {
              const { hasMockSession } = await import('@/api/mocks/auth');
              if (hasMockSession()) return replace('/reviews?mock=1');
            }
            return null;
          },
        }
      : {}),
    element: (
      <LoginPage
        onLoginSuccess={(mock) =>
          router.navigate(import.meta.env.DEV && mock ? '/reviews?mock=1' : '/reviews', {
            replace: true,
            viewTransition: workflowMotionAllowed(),
          })
        }
      />
    ),
  },
  { path: '/reviews', element: <ReviewHomePage /> },
  {
    path: '/reviews/:reviewId/experiments/:experimentId/upload',
    hydrateFallbackElement: <p role="status">문서 업로드 화면을 불러오고 있어요.</p>,
    lazy: async () => {
      const { default: RevisedDocumentPage } = await import('@/pages/RevisedDocumentPage');
      return {
        element: <RevisedDocumentPage />,
      };
    },
  },
  { path: '/reports', element: <AnalysisReportEntryPage /> },
  { path: '/reviews/:reviewId/report', element: <AnalysisReportEntryPage /> },
  {
    path: '/reviews/:reviewId/experiments/:experimentId/report',
    element: <AnalysisReportPage />,
  },
  {
    path: '/reviews/:reviewId/experiments/:experimentId/report/:view',
    element: <AnalysisReportPage />,
  },
  {
    path: '/reviews/:reviewId/experiments/:experimentId/report/questions/:questionId',
    element: <AnalysisReportPage />,
  },
  {
    path: '/reviews/:reviewId/experiments/:experimentId/report/personas/:reviewPersonaId',
    element: <AnalysisReportPage />,
  },
  {
    path: '/documents',
    element: <DocumentRegistrationPage homePath="/reviews" getAnalysisPath={getAnalysisPath} />,
  },
  {
    path: '/documents/:reviewId',
    element: <DocumentRegistrationPage homePath="/reviews" getAnalysisPath={getAnalysisPath} />,
  },
  { path: '/analysis/:reviewId', element: <AnalysisProgressPage /> },
  {
    path: '/questions/:reviewId',
    element: (
      <RequireAnalyzedReview>
        <QuestionSelectionPage homePath="/reviews" getApprovalPath={getApprovalPath} />
      </RequireAnalyzedReview>
    ),
  },
  {
    path: '/approval/:reviewId',
    element: (
      <ReviewRoute section="approval">
        <QuestionApprovalPage />
      </ReviewRoute>
    ),
  },
  {
    path: '/personas/:reviewId',
    element: (
      <ReviewRoute section="personas">
        <PersonaConfigurationPage homePath="/reviews" />
      </ReviewRoute>
    ),
  },
  {
    path: '/reviews/:reviewId/experiments/compare',
    lazy: async () => {
      const { default: ExperimentComparisonPage } =
        await import('@/pages/ExperimentComparisonPage');
      return {
        element: <ExperimentComparisonPage />,
      };
    },
    hydrateFallbackElement: <p role="status">실험 비교 화면을 불러오고 있어요.</p>,
  },
  {
    path: '/reviews/:reviewId/experiments/:experimentId/rerun/:documentVersion/:mode?',
    lazy: async () => {
      const { default: ReExperimentPage } = await import('@/pages/ReExperimentPage');
      return {
        element: <ReExperimentPage homePath="/reviews" />,
      };
    },
    hydrateFallbackElement: <p role="status">재실험 화면을 불러오고 있어요.</p>,
  },
  {
    path: '/reviews/:reviewId/experiments/:experimentId/revision/:questionId?',
    lazy: async () => {
      const { default: DocumentRevisionPage } = await import('@/pages/DocumentRevisionPage');
      return {
        element: <DocumentRevisionPage />,
      };
    },
    hydrateFallbackElement: (
      <p className="p-6 text-(color:--color-sub-text)" role="status">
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
