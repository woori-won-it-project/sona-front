import { renderToStaticMarkup } from 'react-dom/server';
import { createMemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import QuestionSelectionPage from './QuestionSelectionPage';

const state = vi.hoisted(() => ({ locationState: null, previous: null, guard: null }));

vi.mock('react-router', async (original) => ({
  ...(await original()),
  useNavigate: () => vi.fn(),
  useParams: () => ({ reviewId: '201' }),
  useSearchParams: () => [new URLSearchParams()],
  useLocation: () => ({ state: state.locationState }),
  useBlocker: (guard) => {
    state.guard = guard;
    return { state: 'unblocked' };
  },
}));
vi.mock('@/hooks/useQuestionSelection', () => ({
  useQuestionSelection: () => ({
    list: {},
    questions: [],
    selected: [],
    evidence: {},
    busy: false,
    canConfirm: false,
  }),
}));
vi.mock('@/components/layout/ReviewWorkspaceLayout', () => ({
  default: ({ headerStart }) => headerStart ?? null,
}));
vi.mock('@/components/layout/ReviewPreviousStep', () => ({
  default: (props) => {
    state.previous = props;
    return <span>{props.destination}</span>;
  },
}));

describe('resumed question selection navigation', () => {
  beforeEach(() => {
    state.locationState = null;
    state.previous = null;
  });

  it('preserves the document step and browser navigation for a new review', () => {
    renderToStaticMarkup(<QuestionSelectionPage />);
    expect(state.previous.destination).toBe('문서 등록');
    expect(state.guard({ historyAction: 'POP' })).toBe(false);
  });

  it('hides the document step only for the resumed review', () => {
    state.locationState = { resumedReviewId: '201' };
    renderToStaticMarkup(<QuestionSelectionPage />);
    expect(state.previous).toBeNull();
    expect(state.guard({ historyAction: 'POP' })).toBe(true);
    expect(state.guard({ historyAction: 'PUSH' })).toBe(false);
    expect(state.guard({ historyAction: 'REPLACE' })).toBe(false);
  });

  it('does not apply another review’s resume marker', () => {
    state.locationState = { resumedReviewId: '202' };
    renderToStaticMarkup(<QuestionSelectionPage />);
    expect(state.previous.destination).toBe('문서 등록');
    expect(state.guard({ historyAction: 'POP' })).toBe(false);
  });

  it('blocks browser back while keeping the explicit home navigation available', async () => {
    state.locationState = { resumedReviewId: '201' };
    renderToStaticMarkup(<QuestionSelectionPage />);
    const router = createMemoryRouter([{ path: '*', element: null }], {
      initialEntries: ['/reviews', '/questions/201'],
      initialIndex: 1,
    });
    try {
      router.getBlocker('resumed-review', state.guard);
      await router.navigate(-1);
      expect(router.state.location.pathname).toBe('/questions/201');
      expect(router.state.blockers.get('resumed-review').state).toBe('blocked');
      router.state.blockers.get('resumed-review').reset();
      await router.navigate('/reviews');
      expect(router.state.location.pathname).toBe('/reviews');
    } finally {
      router.dispose();
    }
  });
});
