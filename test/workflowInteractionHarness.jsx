import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, afterEach, expect, vi } from 'vitest';

const fixture = vi.hoisted(() => ({
  host: [],
  effects: [],
  layouts: [],
  cells: [],
  cursor: 0,
  capture(factory) {
    return (type, props, ...rest) => {
      if (typeof type === 'string') fixture.host.push({ ...props, tag: type });
      return factory(type, props, ...rest);
    };
  },
}));

vi.mock('react/jsx-runtime', async (original) => {
  const runtime = await original();
  return { ...runtime, jsx: fixture.capture(runtime.jsx), jsxs: fixture.capture(runtime.jsxs) };
});

vi.mock('react/jsx-dev-runtime', async (original) => {
  const runtime = await original();
  return { ...runtime, jsxDEV: fixture.capture(runtime.jsxDEV) };
});

vi.mock('react', async (original) => ({
  ...(await original()),
  // Keep state and refs across explicit SSR passes so event handlers can be
  // exercised without a browser or additional test dependencies.
  useSyncExternalStore: (_subscribe, _snapshot, serverSnapshot) => serverSnapshot(),
  useState(initial) {
    const index = fixture.cursor++;
    if (!(index in fixture.cells)) {
      fixture.cells[index] = typeof initial === 'function' ? initial() : initial;
    }
    return [
      fixture.cells[index],
      (value) => {
        fixture.cells[index] = typeof value === 'function' ? value(fixture.cells[index]) : value;
      },
    ];
  },
  useRef(initial) {
    const index = fixture.cursor++;
    return (fixture.cells[index] ??= { current: initial });
  },
  useLayoutEffect: (effect) => fixture.layouts.push(effect),
  useEffect: (effect) => fixture.effects.push(effect),
}));

vi.mock('react-router', async (original) => ({
  ...(await original()),
  useParams: () => ({ reviewId: fixture.id, experimentId: '8' }),
  useSearchParams: () => [new URLSearchParams(fixture.search)],
  useLocation: () => ({ state: fixture.locationState }),
  useNavigate: () => fixture.navigate,
  useBlocker: () => ({ state: 'unblocked' }),
  Link: ({ to, children }) => <a href={to}>{children}</a>,
  Navigate: ({ to, replace }) => <output data-path={to} data-replace={replace} />,
}));

vi.mock('@/hooks/usePersonaExperiment', () => ({
  usePersonaExperiment: (options) => {
    fixture.personaOptions = options;
    return fixture.persona;
  },
}));

vi.mock('@/hooks/useReviewHome', () => ({
  useReviewHome: () => fixture.home,
  useDeleteReview: () => fixture.home.remove,
}));

vi.mock('@/hooks/useActiveRerun', () => ({
  useActiveRerun: () => fixture.activeRerun ?? null,
}));

vi.mock('@tanstack/react-query', async (original) => ({
  ...(await original()),
  useQueryClient: () => ({}),
}));

vi.mock('@/hooks/useRevisedDocument', () => ({ useRevisedDocument: () => fixture.upload }));

vi.mock('@/hooks/useExperimentReport', () => ({ useExperimentReport: () => fixture.report }));

vi.mock('@/hooks/useReportPdfDownload', () => ({ useReportPdfDownload: () => fixture.pdf }));

vi.mock('@/hooks/useLogin', () => ({
  useLogin: (success, mock) => {
    fixture.onLogin = success;
    fixture.mockLogin = mock;
    return fixture.login;
  },
}));

vi.mock('@/hooks/useAnalysisProgress', async (original) => ({
  ...(await original()),
  useAnalysisProgress: () => fixture.progress,
  useAnalysisReview: (...args) => {
    fixture.analysisArgs = args;
    return { detail: fixture.analysis };
  },
}));

vi.mock('@/hooks/useReportVersions', () => ({ useReportVersions: () => fixture.versions }));

vi.mock('@/hooks/useDocumentRevision', () => ({
  useRevisionQuestion: () => fixture.revision,
}));

vi.mock('@/hooks/statusPolling', async (original) => ({
  ...(await original()),
  useReconnecting: () => ({ reconnecting: fixture.reconnecting }),
}));

vi.mock('@/hooks/useQuestionApproval', () => ({
  useQuestionApproval: ({ selectedId }) => {
    fixture.approvalSelection = selectedId;
    return fixture.approval;
  },
}));

vi.mock('@/components/layout/ReviewWorkspaceLayout', () => ({
  default: ({ children, headerStart }) => (
    <>
      {headerStart}
      {children}
    </>
  ),
}));

function render(element) {
  fixture.host = [];
  fixture.effects = [];
  fixture.layouts = [];
  fixture.cursor = 0;
  return renderToStaticMarkup(element);
}

function control(type, label) {
  const node = fixture.host.find(
    (props) =>
      props.tag === type &&
      (label === undefined || [props['aria-label'], props.children, props.name].includes(label)),
  );
  expect(node, [type, label].join(' ')).toBeDefined();
  return node;
}

beforeEach(() => {
  Object.assign(fixture, {
    cells: [],
    id: '31',
    search: '',
    locationState: null,
    navigate: vi.fn(),
    reconnecting: false,
  });
});

afterEach(() => vi.unstubAllGlobals());

export { fixture, render, control };
