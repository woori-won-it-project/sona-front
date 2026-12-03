import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import QuestionApprovalPage from './QuestionApprovalPage';

const state = vi.hoisted(() => ({
  navigate: vi.fn(),
  perform: vi.fn().mockRejectedValue(new Error('Back API unavailable')),
  step: 'PERSONA_SELECT',
  previous: null,
}));

vi.mock('react-router', async (original) => ({
  ...(await original()),
  useNavigate: () => state.navigate,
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
  beforeEach(() => vi.clearAllMocks());

  it.each(['ANSWER_APPROVE', 'PERSONA_SELECT'])(
    'opens question selection from %s without depending on the back API',
    async (step) => {
      state.step = step;
      renderToStaticMarkup(<QuestionApprovalPage />);
      expect(state.previous.disabled).toBeFalsy();
      await state.previous.onClick();
      expect(state.navigate).toHaveBeenCalledWith('/questions/201');
      expect(state.perform).not.toHaveBeenCalled();
    },
  );
});
