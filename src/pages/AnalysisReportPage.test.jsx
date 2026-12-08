import { state, render, button, uploaded, completed } from '../../test/workflowPageHarness';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { buildMockExperimentReport } from '@/api/mocks/experimentReport';
import AnalysisReportPage, { AnalysisReportEntryPage } from './AnalysisReportPage';

const rerunDetail = {
  ...completed,
  currentStep: 'EXPERIMENT',
  activeExperiment: {
    experimentId: 12,
    experimentType: 'RERUN',
    parentExperimentId: 11,
    roundNumber: 2,
    status: 'RUNNING',
    documentId: 7,
    documentVersion: 2,
  },
};

describe('분석 리포트', () => {
  let report;

  beforeEach(() => {
    state.params = { reviewId: '31', experimentId: '8' };
    report = buildMockExperimentReport(state.params);
    state.hooks.report = { data: report };
  });

  it('요약에서 문항과 페르소나 탭으로 해당 리뷰와 실험을 유지한다', () => {
    const html = render(<AnalysisReportPage />);
    expect(html).toContain('평균 이해도');
    expect(html).toContain('/reviews/31/experiments/8/report/questions');
    expect(html).toContain('/reviews/31/experiments/8/report/personas');
  });

  it('지정한 문항과 페르소나의 저장된 데이터만 상세로 표시한다', () => {
    const [question] = report.questions;
    state.params = { ...state.params, view: 'questions', questionId: String(question.questionId) };
    expect(render(<AnalysisReportPage />)).toContain(question.title);
    const [persona] = report.personas;
    state.params = {
      reviewId: '31',
      experimentId: '8',
      reviewPersonaId: String(persona.reviewPersonaId),
    };
    expect(render(<AnalysisReportPage />)).toContain(persona.name);
    state.params.reviewPersonaId = '999999';
    expect(render(<AnalysisReportPage />)).toContain('이 실험에 참여한 페르소나를 찾을 수 없어요.');
  });

  it.each(['segments', 'personas'])('%s 탭에서 집계된 결과를 표시한다', (view) => {
    state.params.view = view;
    const html = render(<AnalysisReportPage />);
    expect(html).toContain('금융');
    if (view === 'personas') expect(html).toContain(report.personas[0].name);
    else expect(html).toContain('평균 정답률');
  });

  it('실험 미완료 오류에 상태 확인과 재조회만 제공한다', () => {
    const refetch = vi.fn();
    state.hooks.report = { isError: true, error: { code: 'REPORT_NOT_READY' }, refetch };
    const html = render(<AnalysisReportPage />);
    expect(html).toContain('아직');
    button('다시 시도').onClick();
    expect(refetch).toHaveBeenCalledExactlyOnceWith({ cancelRefetch: false });
  });

  it('최신 리포트 진입에서 완료된 버전 중 실험 차수가 가장 높은 버전으로 이동한다', () => {
    state.hooks['report-entry'] = {
      data: [
        { experimentId: 8, roundNumber: 3 },
        { experimentId: 9, roundNumber: 1 },
      ],
    };
    expect(render(<AnalysisReportEntryPage />)).toContain(
      'data-destination="/reviews/31/experiments/8/report"',
    );
  });

  it('재실험 중이면 리포트 위에 진행 화면으로 가는 안내를 보인다 (이슈 #283)', () => {
    state.hooks['active-rerun'] = { data: rerunDetail };
    const html = render(<AnalysisReportPage />);
    expect(html).toContain('이 검수는 수정본으로 재실험하고 있어요.');
    expect(html).toContain('href="/reviews/32/experiments/12/rerun/2"');
    state.hooks['active-rerun'] = { data: { ...completed, activeExperiment: null } };
    expect(render(<AnalysisReportPage />)).not.toContain('재실험 진행 중');
  });

  it('리포트 목록의 재실험 중인 검수에 진행 화면 링크를 보인다 (이슈 #283)', () => {
    state.params = {};
    state.hooks['report-entry'] = { data: [{ ...completed, currentStep: 'EXPERIMENT' }] };
    state.hooks['active-rerun'] = { data: rerunDetail };
    const html = render(<AnalysisReportEntryPage />);
    expect(html).toContain('/reviews/32/report');
    expect(html).toContain('href="/reviews/32/experiments/12/rerun/2"');
  });

  it('리포트 목록에는 실험이 완료된 검수만 표시한다', () => {
    state.params = {};
    state.hooks['report-entry'] = { data: [uploaded, completed] };
    const html = render(<AnalysisReportEntryPage />);
    expect(html).toContain('/reviews/32/report');
    expect(html).not.toContain('/reviews/31/report');
  });
});
