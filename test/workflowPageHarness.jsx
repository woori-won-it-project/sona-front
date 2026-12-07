import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, expect, vi } from 'vitest';

const state = vi.hoisted(() => ({
  hooks: {},
  params: {},
  search: '',
  location: {},
  navigate: vi.fn(),
  buttons: [],
  capture:
    (factory) =>
    (type, props, ...rest) => {
      if (type === 'button' && props.onClick) state.buttons.push(props);
      return factory(type, props, ...rest);
    },
}));

vi.mock('react/jsx-runtime', async (original) => {
  const runtime = await original();
  return { ...runtime, jsx: state.capture(runtime.jsx), jsxs: state.capture(runtime.jsxs) };
});

vi.mock('react/jsx-dev-runtime', async (original) => {
  const runtime = await original();
  return { ...runtime, jsxDEV: state.capture(runtime.jsxDEV) };
});

vi.mock('react', async (original) => ({
  ...(await original()),
  useSyncExternalStore: (subscribe, getSnapshot, getServerSnapshot = getSnapshot) =>
    getServerSnapshot(),
}));

vi.mock('react-router', async (original) => ({
  ...(await original()),
  Link: ({ to, children, className, 'aria-current': current }) => (
    <a href={to} className={className} aria-current={current}>
      {children}
    </a>
  ),
  Navigate: ({ to }) => <output data-destination={to} />,
  useNavigationType: () => 'POP',
  useNavigate: () => state.navigate,
  useLocation: () => state.location,
  useParams: () => state.params,
  useSearchParams: () => [new URLSearchParams(state.search), state.hooks.setSearch],
  useBlocker: () => ({ state: 'unblocked' }),
}));

vi.mock('@tanstack/react-query', async (original) => ({
  ...(await original()),
  useQuery: ({ queryKey }) => state.hooks[queryKey[0]] ?? {},
  useMutation: () => ({}),
  useQueryClient: () => ({}),
}));

vi.mock('@/hooks/useReviewHome', () => ({
  useReviewHome: () => state.hooks.home,
  useDeleteReview: () => state.hooks.remove ?? {},
}));

vi.mock('@/hooks/useDocumentRegistration', () => ({
  useDocumentRegistration: () => state.hooks.registration,
}));

vi.mock('@/hooks/useReviewFilenameConfirmation', () => ({
  useReviewFilenameConfirmation: (options) => {
    state.hooks.filenameOptions = options;
    return state.hooks.filename;
  },
}));

vi.mock('@/hooks/useQuestionApproval', () => ({
  useQuestionApproval: () => state.hooks.approval,
}));

vi.mock('@/hooks/usePersonaExperiment', () => ({
  usePersonaExperiment: () => state.hooks.persona,
}));

vi.mock('@/hooks/useReExperiment', () => ({
  useReExperiment: (options) => {
    state.hooks.rerunOptions = options;
    return state.hooks.rerun;
  },
}));

vi.mock('@/hooks/useExperimentReport', () => ({
  useExperimentReport: () => state.hooks.report,
}));

vi.mock('@/hooks/useReportVersions', () => ({
  useReportVersions: () => state.hooks.versions ?? {},
}));

vi.mock('@/hooks/useReportPdfDownload', () => ({
  useReportPdfDownload: () => state.hooks.pdf ?? {},
}));

vi.mock('@/hooks/useDocumentRevision', () => ({
  useDocumentRevision: () => state.hooks.revision,
  useRevisionQuestion: () => state.hooks.revisionQuestion,
}));

vi.mock('@/hooks/useExperimentComparison', () => ({
  useExperimentComparison: (options) => {
    state.hooks.comparisonOptions = options;
    return state.hooks.comparison;
  },
}));

function render(element) {
  state.buttons = [];
  return renderToStaticMarkup(element);
}

function button(label) {
  const result = state.buttons.find(
    (props) => props['aria-label'] === label || props.children === label,
  );
  expect(result, label).toBeDefined();
  return result;
}

const uploaded = {
  reviewId: 31,
  status: 'IN_PROGRESS',
  currentStep: 'DOC_UPLOAD',
  filename: '설명서.pdf',
};

const completed = {
  reviewId: 32,
  status: 'COMPLETED',
  currentStep: 'REPORT',
  filename: '완료.pdf',
  documentType: 'TERMS',
};

beforeEach(() => {
  state.params = {};
  state.search = '';
  state.location = { key: 'test-entry' };
  state.navigate.mockReset();
  state.hooks = {};
});

export { state, render, button, uploaded, completed };
