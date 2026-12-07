import { fixture, render, control } from '../../test/workflowInteractionHarness';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  RevisionComparison,
  RevisionQuestionList,
} from '@/components/revisions/DocumentRevisionContent';

describe('수정 제안', () => {
  const original = {
    text: '기존 문구입니다.',
    filename: '설명서.pdf',
    page: 7,
    version: 1,
    readCount: 3,
  };
  const page = <RevisionComparison revision={{ useMock: false }} questionId={71} />;

  beforeEach(() => {
    fixture.revision = {
      detail: { data: { original, nextVersion: 2, personaCount: 5 } },
      generate: vi.fn(),
      check: vi.fn(),
      ready: true,
    };
  });

  it('불확실한 접수는 생성 대신 상태를 확인하고 원문을 계속 보여 준다', () => {
    expect(render(page)).toContain('기존 설명문(V1)');
    control('button', 'AI 수정 문구 생성하기').onClick();
    expect(fixture.revision.generate).toHaveBeenCalledOnce();
    fixture.revision.uncertain = true;
    const html = render(page);
    expect(html).toContain(original.text);
    expect(html).toContain('p.7');
    expect(html).toContain('생성 요청의 처리 여부를 확인하지 못했어요.');
    expect(html).not.toContain('AI 수정 문구 생성하기');
    control('button', '생성 상태 확인').onClick();
    expect(fixture.revision.check).toHaveBeenCalledOnce();
  });

  it('상태 조회 오류를 재시도하고 결과의 출처, 변경 부분과 확인 사항을 표시한다', () => {
    const refetch = vi.fn();
    fixture.revision.detail = { isError: true, refetch };
    expect(render(page)).toContain('문항 정보를 불러오지 못했어요.');
    control('button', '다시 시도').onClick();
    expect(refetch).toHaveBeenCalledWith({ cancelRefetch: false });
    fixture.revision.detail = {
      data: {
        original,
        suggestion: {
          text: '개선 문구입니다.',
          reason: '더 명확하게 표현',
          changes: ['용어를 풀어 씀'],
          checks: ['한도 확인'],
        },
      },
    };
    const html = render(page);
    expect(html).toMatch(/<del[^>]*>기존/);
    expect(html).toMatch(/<ins[^>]*>개선/);
    for (const text of ['설명서.pdf', '더 명확하게 표현', '용어를 풀어 씀', '한도 확인']) {
      expect(html).toContain(text);
    }
  });

  it('일괄 생성은 출처가 있고 생성 가능한 선택 항목만 제출하며 실패 시 상태를 재조회한다', () => {
    const questions = [
      { questionId: 71, number: 1, questionText: '첫 문항', level: 'RISK', accuracy: 33.6 },
      {
        questionId: 72,
        number: 2,
        questionText: '둘째 문항',
        sourceUnavailableReason: 'DOCUMENT_VERSION_UNAVAILABLE',
      },
    ];
    const revision = {
      bulk: {},
      bulkTargets: [],
      context: {},
      generateBulk: vi.fn(),
      checkBulk: vi.fn(),
    };
    const list = (
      <RevisionQuestionList
        questions={questions}
        revision={revision}
        getQuestionPath={(id) => '/revision/' + id}
      />
    );
    const html = render(list);
    expect(html).toContain('정답률 34%');
    expect(html).toContain('문서 버전 미확인');
    expect(control('input', 'Q2 선택').disabled).toBe(true);
    control('button', '전체 선택').onClick();
    render(list);
    expect(control('input', 'Q1 선택').checked).toBe(true);
    const submit = fixture.host.find(
      ({ children }) => Array.isArray(children) && children[0] === '선택 문항 수정 문구 생성 (',
    );
    expect(submit.disabled).toBe(false);
    submit.onClick();
    expect(revision.generateBulk).toHaveBeenCalledWith([questions[0]]);
    revision.bulk.isError = true;
    expect(render(list)).toContain('요청 결과를 확인하지 못했어요.');
    expect(control('input', 'Q1 선택').checked).toBe(false);
    control('button', '생성 상태 확인').onClick();
    expect(revision.checkBulk).toHaveBeenCalledOnce();
  });
});
