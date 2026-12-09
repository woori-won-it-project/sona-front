import { state, render, button, uploaded } from '../../test/workflowPageHarness';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { consumeAnalysisIntent } from './analysisProgressState';
import DocumentRegistrationPage from './DocumentRegistrationPage';

describe('문서 등록 화면', () => {
  const summary = { name: '신규설명서.pdf', size: 100 };
  const policy = { name: '신규약관.pdf', size: 200 };

  beforeEach(() => {
    state.hooks.registration = {
      detail: {},
      documents: {},
      errors: {},
      register: vi.fn(),
      isSavedDocument: vi.fn(),
    };
    state.hooks.filename = { start: vi.fn() };
  });

  it('첨부 전에 파일 한도와 큰 약관 처리 방식을 안내한다 (이슈 #286)', () => {
    const html = render(<DocumentRegistrationPage />);
    expect(html).toContain('PDF · 최대 50MB');
    expect(html).toContain('1,000쪽이 넘는 통합약관도 올릴 수 있어요.');
    expect(html).toContain('직접 작성 질문은 질문과 관련된 쪽만 골라 확인해요.');
    // 상품설명서 칸에는 약관 안내를 붙이지 않는다
    expect(html.split('1,000쪽이 넘는 통합약관').length).toBe(2);
  });

  it('약관이 없으면 분석 시작을 차단하고 필요한 문서를 안내한다', () => {
    state.hooks.registration.documents = { summary };
    state.hooks.registration.errors = { policy: 'mismatch' };
    const html = render(<DocumentRegistrationPage />);
    expect(html).toContain('약관을 추가하면 분석을 시작할 수 있어요.');
    expect(html).toContain('파일명에 ‘약관’이 들어간 PDF');
    expect(button('분석 시작').disabled).toBe(true);
  });

  it('두 파일의 등록이 확인된 뒤 분석 실행 의도를 인계한다', async () => {
    const documents = { summary, policy };
    state.hooks.registration.documents = documents;
    state.hooks.registration.canRegister = true;
    state.hooks.registration.register.mockResolvedValue({ reviewId: 31 });
    expect(
      render(
        <DocumentRegistrationPage getAnalysisPath={({ reviewId }) => '/analysis/' + reviewId} />,
      ),
    ).toContain('첨부 파일을 저장해요.');
    button('분석 시작').onClick();
    expect(state.hooks.filename.start).toHaveBeenCalledOnce();
    expect(state.hooks.filenameOptions.documents).toEqual(documents);
    await state.hooks.filenameOptions.register();
    expect(state.navigate).toHaveBeenCalledWith(
      '/analysis/31',
      expect.objectContaining({
        replace: true,
        state: { analysisIntent: expect.any(String) },
      }),
    );
    expect(consumeAnalysisIntent('31', state.navigate.mock.calls[0][1].state.analysisIntent)).toBe(
      true,
    );
  });

  it('복원된 문서 조회 오류는 재시도를 제공하고 404는 검수 없음으로 안내한다', () => {
    state.params = { reviewId: '31' };
    const refetch = vi.fn();
    state.hooks.registration.detail = { isError: true, refetch };
    expect(render(<DocumentRegistrationPage />)).toContain('등록된 문서를 불러오지 못했어요.');
    button('다시 시도').onClick();
    expect(refetch).toHaveBeenCalledOnce();
    state.hooks.registration.detail.error = { status: 404 };
    const html = render(<DocumentRegistrationPage />);
    expect(html).toContain('검수 정보를 찾을 수 없어요.');
    expect(html).not.toContain('다시 시도');
  });

  it('질문 화면에서 돌아온 고객은 저장된 두 PDF를 확인하고 질문 선택으로 복귀한다', () => {
    state.params = { reviewId: '31' };
    state.location.state = { fromQuestionSelection: true };
    state.hooks.registration.documents = { summary, policy };
    state.hooks.registration.detail = {
      isSuccess: true,
      data: { ...uploaded, currentStep: 'QUESTION_SELECT' },
    };
    state.hooks.registration.isSavedDocument.mockReturnValue(true);
    const html = render(<DocumentRegistrationPage />);
    expect(html).toContain(summary.name);
    expect(html).toContain(policy.name);
    button('검증 질문 선택으로').onClick();
    expect(state.navigate).toHaveBeenCalledWith('/questions/31');
  });
});
