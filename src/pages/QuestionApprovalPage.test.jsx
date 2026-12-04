import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import QuestionApprovalPage from './QuestionApprovalPage';

const state = vi.hoisted(() => ({
  navigate: vi.fn(),
  perform: vi.fn().mockRejectedValue(new Error('Back API unavailable')),
  step: 'PERSONA_SELECT',
  previous: null,
  locationState: null,
}));

vi.mock('react-router', async (original) => ({
  ...(await original()),
  useNavigate: () => state.navigate,
  useLocation: () => ({ state: state.locationState }),
  useParams: () => ({ reviewId: '201' }),
  useSearchParams: () => [new URLSearchParams()],
  useBlocker: () => ({ state: 'unblocked' }),
}));
vi.mock('@/hooks/useQuestionApproval', () => ({
  useQuestionApproval: () => ({
    review: { data: { currentStep: state.step } },
    list: {},
    detail: {},
    questions: [],
    available: true,
    busy: false,
    perform: state.perform,
  }),
}));
vi.mock('@/components/layout/ReviewWorkspaceLayout', () => ({
  default: ({ headerStart }) => headerStart,
}));
vi.mock('@/components/layout/ReviewPreviousStep', () => ({
  default: (props) => {
    state.previous = props;
    return null;
  },
}));

describe('approval previous page navigation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.locationState = null;
  });

  it('keeps the resume origin when returning to question selection', async () => {
    state.locationState = { resumedReviewId: '201' };
    renderToStaticMarkup(<QuestionApprovalPage />);
    await state.previous.onClick();
    expect(state.navigate).toHaveBeenCalledWith('/questions/201', {
      // 브라우저 뒤로 가기와 구분하려고 되돌리기 표시(stepBack)를 함께 넘긴다
      state: { resumedReviewId: '201', stepBack: expect.any(String) },
    });
    expect(state.perform).not.toHaveBeenCalled();
  });

  it.each(['ANSWER_APPROVE', 'PERSONA_SELECT'])(
    'opens question selection from %s without depending on the back API',
    async (step) => {
      state.step = step;
      renderToStaticMarkup(<QuestionApprovalPage />);
      expect(state.previous.disabled).toBeFalsy();
      await state.previous.onClick();
      expect(state.navigate).toHaveBeenCalledWith('/questions/201', {
        state: { stepBack: expect.any(String) },
      });
      expect(state.perform).not.toHaveBeenCalled();
    },
  );
});
