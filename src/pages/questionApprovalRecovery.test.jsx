import { fixture, render, control } from '../../test/workflowInteractionHarness';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import QuestionApprovalPage, {
  ApprovalDetail,
  MissingApprovalDialog,
} from './QuestionApprovalPage';

describe('문항 승인 복구', () => {
  const question = {
    questionId: 71,
    questionText: '보험금 지급 횟수는?',
    status: 'SELECTED',
    referenceAnswer: 'A',
    options: [
      { optionKey: 'A', optionText: '한 번', correct: true },
      { optionKey: 'B', optionText: '두 번' },
      { optionKey: 'C', optionText: '세 번' },
    ],
    referenceAnswerReason: '연간 최대 2회까지 지급합니다.',
    evidences: [
      { documentId: 13, sourcePage: 4, clauseNumber: '제3조', evidenceText: '별도 근거' },
      { type: 'DISPUTE_CASE', caseTitle: '지급 한도 사례', evidenceText: '분쟁 근거' },
    ],
  };
  const page = <QuestionApprovalPage />;

  beforeEach(() => {
    fixture.approval = {
      review: {
        data: {
          currentStep: 'ANSWER_APPROVE',
          documents: [{ documentId: 13, filename: '보장약관.pdf', documentType: 'TERMS' }],
        },
      },
      list: { refetch: vi.fn() },
      detail: { data: question },
      questions: [question],
      selected: question,
      available: true,
      perform: vi.fn(),
    };
  });

  it('근거와 출처를 표시하고 승인 거절 후 변경한 답안을 다시 제출할 수 있다', async () => {
    fixture.approval.perform.mockRejectedValueOnce({ code: 'REVIEW_LOCKED' });
    fixture.approval.perform.mockResolvedValueOnce({});
    const html = render(page);
    expect(html).toContain('연간 최대 2회');
    expect(html).toContain('보장약관.pdf');
    expect(html).toContain('PDF p.4');
    expect(html).toContain('제3조');
    fixture.effects[0]();
    const answer = fixture.host.find(
      ({ tag, type, value }) => tag === 'input' && type === 'radio' && value === 'B',
    );
    expect(answer).toBeDefined();
    answer.onChange();
    render(page);
    control('button', '답안 승인').onClick();
    await vi.waitFor(() => {
      expect(render(page)).toContain('실험이 시작된 검수는 기준답안을 변경할 수 없어요.');
    });
    expect(control('button', '답안 승인').disabled).toBeFalsy();
    control('button', '답안 승인').onClick();
    await vi.waitFor(() => {
      expect(render(page)).not.toContain('실험이 시작된 검수는 기준답안을 변경할 수 없어요.');
    });
    expect(fixture.approval.perform.mock.calls).toEqual([
      [{ action: 'approve', targetId: 71, referenceAnswer: 'B' }],
      [{ action: 'approve', targetId: 71, referenceAnswer: 'B' }],
    ]);
  });

  it('완료 요청에서 누락 응답을 받으면 갱신한 문항 목록을 보여 준다', async () => {
    const approved = { ...question, status: 'APPROVED' };
    Object.assign(fixture.approval, { questions: [approved], selected: approved });
    fixture.approval.detail.data = approved;
    fixture.approval.perform.mockRejectedValue({
      code: 'QUESTION_NOT_APPROVED',
      details: { questionIds: [71] },
    });
    fixture.approval.list.refetch.mockResolvedValue({ data: [question] });
    expect(render(page)).toContain('모든 문항의 기준답안이 승인되었습니다.');
    fixture.effects[0]();
    control('button', '페르소나 선택으로').onClick();
    await vi.waitFor(() => expect(render(page)).toContain('아직 승인하지 않은 문항이 있어요'));
    expect(fixture.approval.list.refetch).toHaveBeenCalledOnce();
    expect(fixture.navigate).not.toHaveBeenCalled();
  });
});

it('승인 보기는 실제 측정 폭에 맞춰 줄을 바꾸고 긴 분쟁 근거는 펼칠 수 있게 한다', () => {
  const item = {
    questionId: 71,
    questionText: '지급 한도는?',
    referenceAnswer: 'A',
    evidences: [
      {
        caseTitle: '지급 한도 사례',
        evidenceText: '여러 줄의 분쟁 근거',
        sourceUrl: 'https://example.test/case',
      },
    ],
  };
  const options = [{ value: 'A', label: 'A. 지급 한도' }];
  const observers = [];
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback) {
        this.callback = callback;
        this.observe = vi.fn();
        this.disconnect = vi.fn();
        observers.push(this);
      }
    },
  );
  vi.stubGlobal('getComputedStyle', () => ({
    lineHeight: '10px',
    paddingLeft: '5px',
    paddingRight: '5px',
    borderLeftWidth: '1px',
    borderRightWidth: '1px',
    columnGap: '4px',
  }));
  const heading = { getBoundingClientRect: () => ({ width: 20 }) };
  const measure = { textContent: '지급 한도', getBoundingClientRect: () => ({ width: 50 }) };
  let width = 100;
  const card = {
    getBoundingClientRect: () => ({ width }),
    querySelector: (selector) => (selector === '.approval-option-heading' ? heading : measure),
  };
  const tray = {
    querySelectorAll: () => [card],
    toggleAttribute: vi.fn(),
    removeAttribute: vi.fn(),
  };
  const page = <ApprovalDetail item={item} options={options} answer="A" />;
  expect(render(page)).toContain('지급 한도 사례');
  fixture.host.find((props) => props.className?.startsWith('approval-answer-tray')).ref.current =
    tray;
  const cleanupLayout = fixture.layouts[0]();
  expect(tray.toggleAttribute).toHaveBeenLastCalledWith('data-inline-options', true);
  width = 65;
  observers[0].callback();
  expect(tray.toggleAttribute).toHaveBeenLastCalledWith('data-inline-options', false);
  fixture.host.find((props) => props.tag === 'p' && props.ref).ref.current = {
    getBoundingClientRect: () => ({ height: 65 }),
  };
  const cleanupEvidence = fixture.effects[0]();
  observers[1].callback();
  render(page);
  expect(control('button', '전체 내용 보기')['aria-expanded']).toBe(false);
  control('button', '전체 내용 보기').onClick();
  render(page);
  expect(control('button', '접기')['aria-expanded']).toBe(true);
  cleanupEvidence();
  cleanupLayout();
  expect(tray.removeAttribute).toHaveBeenCalledWith('data-inline-options');
  expect(observers.every((observer) => observer.disconnect.mock.calls.length === 1)).toBe(true);
});

it('미승인 모달에서 검토할 문항을 선택하면 해당 ID를 전달하고 모달을 닫는다', async () => {
  const question = { questionId: 79, questionText: '검토할 문항', status: 'SELECTED' };
  const onClose = vi.fn();
  const onSelect = vi.fn();
  const page = (
    <MissingApprovalDialog
      missing={[question]}
      questions={[question]}
      onClose={onClose}
      onSelect={onSelect}
    />
  );
  expect(render(page)).toContain(question.questionText);
  const dialog = {
    open: true,
    isConnected: true,
    showModal: vi.fn(),
    close: vi.fn(() => {
      dialog.open = false;
    }),
  };
  control('dialog').ref.current = dialog;
  const cleanup = fixture.effects[0]();
  expect(dialog.showModal).toHaveBeenCalledOnce();
  vi.stubGlobal('getComputedStyle', () => ({ opacity: '0' }));
  const row = fixture.host.find(
    ({ tag, children }) =>
      tag === 'button' &&
      Array.isArray(children) &&
      children.some((child) => child.props?.children === '검토하기'),
  );
  expect(row).toBeDefined();
  row.onClick();
  expect(onSelect).toHaveBeenCalledWith(79, { keepDialog: true });
  expect(onClose).toHaveBeenCalledOnce();
  cleanup();
  expect(dialog.close).toHaveBeenCalledTimes(2);
});
