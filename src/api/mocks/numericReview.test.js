import { describe, expect, it } from 'vitest';
import { mockPersonaCatalog } from './personaCatalog';
import { getNumericExperimentReport, numericReportVersions } from './numericExperimentReport';
import { numericReExperiment } from './numericReExperiment';
import { createMockDocumentRevisionApi } from './documentRevision';
import { startMockRevisedDocument } from './revisedDocument';
import { createMockExperimentComparison } from './experimentComparison';
import { topProblems, segmentGrid } from '@/pages/experimentReportState';
import {
  approveNumericQuestion,
  getNumericReview,
  numericQuestions,
  numericQuestionsFor,
  retryNumericRun,
  settleNumericRun,
  startNumericRun,
  selectNumericAnswer,
  updateNumericReview,
} from './numericReview';
import {
  classifyNumericOption,
  gradeNumericResponses,
  classifyNumericChoices,
  numericApprovalIssue,
  numericStats,
  personaQuestion,
  sameNumericConditions,
  validateNumericItem,
} from '@/utils/numericExperiment';

const ids = mockPersonaCatalog.map(({ personaId }) => personaId);
const questionIds = numericQuestions.map(({ questionId }) => questionId);
function setup(reviewId, selection = questionIds) {
  updateNumericReview(reviewId, { selection });
  for (const questionId of selection) approveNumericQuestion(reviewId, questionId);
}

describe('numeric review scenario', () => {
  it('derives the specified 405 responses from stable option IDs for both document versions', () => {
    setup('test-81');
    const v1 = startNumericRun('test-81', 1, ids, 0);
    expect(v1.questions[0].options.map(({ grade }) => grade)).toEqual([
      'CORRECT',
      'CRITICAL_INCORRECT',
      'CRITICAL_INCORRECT',
    ]);
    const before = settleNumericRun('test-81', 1, 3200);
    expect(before.result.counts).toEqual({ CORRECT: 288, INCORRECT: 36, CRITICAL_INCORRECT: 81 });
    updateNumericReview('test-81', { revised: { filename: '상품설명서_v2.pdf', questionIds } });
    startNumericRun('test-81', 2, undefined, 4000);
    const after = settleNumericRun('test-81', 2, 7200);
    expect(after.result.counts).toEqual({ CORRECT: 362, INCORRECT: 23, CRITICAL_INCORRECT: 20 });
    expect(sameNumericConditions(before, after)).toBe(true);
    expect(settleNumericRun('test-81', 2, 8000)).toEqual(after);
    const stats = numericStats(before.result.records);
    expect(stats.scored).toBe(405);
    expect(stats.criticalPeople).toBeLessThan(81);
    expect(
      numericStats(after.result.records).rates.CRITICAL_INCORRECT - stats.rates.CRITICAL_INCORRECT,
    ).toBeCloseTo(-15.0617, 4);
  });

  it('feeds the redesigned report with only the selected saved snapshot and exposes completed versions', () => {
    const reviewId = 'pr44-bridge';
    setup(reviewId, [1, 2]);
    startNumericRun(reviewId, 1, ids.slice(0, 81), 0);
    const scope = { reviewId, experimentId: 1 };
    expect(() => getNumericExperimentReport(scope)).toThrow(
      expect.objectContaining({ code: 'REPORT_NOT_READY' }),
    );
    expect(numericReportVersions(reviewId)).toEqual([]);
    const run = settleNumericRun(reviewId, 1, 3200);
    const report = getNumericExperimentReport(scope);
    expect(report.summary).toMatchObject({
      personaCount: 81,
      questionCount: 2,
      averageScore: 70.4,
    });
    expect(report.questions[0]).toMatchObject({
      criticalCount: 27,
      wrongCount: 0,
      causes: { unknown: 27 },
    });
    expect(
      report.questions[0].options.filter((option) => option.critical).map((option) => option.count),
    ).toEqual([15, 12]);
    expect(report.personas.flatMap((persona) => persona.answers)).toHaveLength(run.result.scored);
    expect(report.personas[0]).toMatchObject({
      reviewPersonaId: ids[0],
      name: mockPersonaCatalog[0].name,
    });
    expect(report.hasReadingTrace).toBe(false);
    expect(topProblems(report.questions, 81).map((item) => item.questionId)).toEqual([1, 2]);
    expect(
      segmentGrid(report.personas)
        .flatMap((row) => row.cells)
        .reduce((n, cell) => n + cell.people.length, 0),
    ).toBe(81);
    expect(numericReportVersions(reviewId)).toMatchObject([{ experimentId: 1, roundNumber: 1 }]);
  });

  it('keeps the approved numeric snapshot through the dev revision, upload, rerun and comparison adapters', async () => {
    const reviewId = '1442';
    setup(reviewId, [1, 2]);
    startNumericRun(reviewId, 1, ids, 0);
    const baseline = settleNumericRun(reviewId, 1, 3200);
    const scope = { reviewId, experimentId: '1' };
    const revision = createMockDocumentRevisionApi('numeric');
    const context = await revision.getContext(scope);
    expect(context.questions.map((item) => item.questionId)).toEqual(['1', '2']);
    expect((await revision.getDetail({ ...scope, questionId: '2' })).original?.text).toBe(
      baseline.questions[1].original,
    );

    const file = new File(['%PDF-1.7\n%%EOF'], '상품설명서_numeric-updated.pdf', {
      type: 'application/pdf',
    });
    const handoff = await startMockRevisedDocument({ ...scope, scenario: 'numeric', file });
    expect(handoff).toMatchObject({ experimentId: '2', documentVersion: '2' });
    expect(numericReExperiment.getExperiment(handoff)).toMatchObject({
      status: 'RUNNING',
      resultsSaved: false,
    });
    const rerun = settleNumericRun(reviewId, 2, Date.now() + 3200);
    expect(numericReExperiment.getExperiment(handoff)).toMatchObject({
      status: 'COMPLETED',
      resultsSaved: true,
    });
    expect(rerun.questions).toEqual(baseline.questions);
    expect(numericReportVersions(reviewId).map(({ roundNumber }) => roundNumber)).toEqual([1, 2]);

    const compare = createMockExperimentComparison('numeric');
    const comparison = await compare({
      reviewId,
      baselineExperimentId: '1',
      targetExperimentId: '2',
    });
    expect(comparison.baseline.criticalCount).toBe(41);
    expect(comparison.target.criticalCount).toBe(11);
    expect(comparison.rows[0]).toMatchObject({
      questionId: 1,
      after: baseline.questions[0].suggestion,
    });
  });

  it('uses selected personas and questions, and fails a response without counting it as an overestimate', () => {
    setup('test-3', [2, 3]);
    startNumericRun('test-3', 1, ids.slice(0, 3), 0, 'DUPLICATE_RESPONSE');
    const failed = settleNumericRun('test-3', 1, 3200);
    expect(failed.status).toBe('FAILED');
    expect(failed.result.records).toHaveLength(6);
    expect(failed.result.incomplete).toBe(1);
    expect(failed.result.scored).toBe(5);
    expect(failed.result.records[0]).toMatchObject({ status: 'DUPLICATE_RESPONSE' });
    expect(failed.result.records[0]).not.toHaveProperty('grade');
    retryNumericRun('test-3', 1, 4000);
    const retried = settleNumericRun('test-3', 1, 7200);
    expect(retried.status).toBe('COMPLETED');
    expect(retried.result.scored).toBe(6);
  });

  it('publishes question text and choices only and grades a stable choice across presentation orders', () => {
    const item = { ...numericQuestions[1], approved: true };
    const publicItem = personaQuestion(item);
    expect(publicItem).not.toHaveProperty('correctOptionId');
    expect(publicItem.options.every((x) => !('grade' in x))).toBe(true);
    const response = { personaId: 1, questionId: 2, optionId: item.options[0].id };
    const reversed = { ...item, options: [...item.options].reverse() };
    expect(gradeNumericResponses([item], [1], [response])).toEqual(
      gradeNumericResponses([reversed], [1], [response]),
    );
    expect(
      gradeNumericResponses([item], [1], [{ ...response, optionId: 'bad' }]).records[0].status,
    ).toBe('INVALID_OPTION');
    expect(gradeNumericResponses([item], [1], []).records[0].status).toBe('MISSING_RESPONSE');
    expect(
      gradeNumericResponses([{ ...item, approved: false }], [1], [response]).records[0].status,
    ).toBe('UNAPPROVED_QUESTION');
    expect(numericStats([]).rates.CRITICAL_INCORRECT).toBe(0);
  });

  it('approves the reviewer choice and preserves completed grading after a later reapproval', () => {
    const reviewId = 'test-edit';
    setup(reviewId, [1]);
    const getItem = () => numericQuestionsFor(getNumericReview(reviewId))[0];
    const fixture = numericQuestions[0];
    const second = fixture.options[1].id;
    const first = fixture.options[0].id;
    expect(getItem().approved).toBe(true);
    selectNumericAnswer(reviewId, 1, first);
    expect(getItem().approved).toBe(true);
    selectNumericAnswer(reviewId, 1, second);
    expect(getItem().approved).toBe(false);
    expect(getItem().options.map(({ grade }) => grade)).toEqual([
      'INCORRECT',
      'CORRECT',
      'CRITICAL_INCORRECT',
    ]);
    expect(getItem().approvalIssue).toBeNull();
    expect(getItem().recommendedOptionId).toBe(first);
    expect(startNumericRun(reviewId, 1, [1], 0)).toBeNull();
    approveNumericQuestion(reviewId, 1);
    expect(getItem()).toMatchObject({
      approved: true,
      correctOptionId: second,
      questionVersion: 2,
    });
    startNumericRun(reviewId, 1, ids, 0);
    const snapshot = settleNumericRun(reviewId, 1, 3200);
    expect(snapshot.result.counts).toEqual({ CORRECT: 15, INCORRECT: 54, CRITICAL_INCORRECT: 12 });
    selectNumericAnswer(reviewId, 1, first);
    expect(getItem().approved).toBe(false);
    approveNumericQuestion(reviewId, 1);
    expect(getItem()).toMatchObject({ approved: true, correctOptionId: first, questionVersion: 3 });
    expect(getNumericReview(reviewId).runs[1]).toEqual(snapshot);
    expect(snapshot.questions[0].correctOptionId).toBe(second);
  });

  it('flips the lower-is-better grades and requires evidence and direction before approval', () => {
    const reviewId = 'test-lower';
    setup(reviewId, [2, 99]);
    const fixture = numericQuestions[1];
    selectNumericAnswer(reviewId, 2, fixture.options[2].id);
    const [item, custom] = numericQuestionsFor(getNumericReview(reviewId));
    expect(item.options.map(({ grade }) => grade)).toEqual([
      'CRITICAL_INCORRECT',
      'CRITICAL_INCORRECT',
      'CORRECT',
    ]);
    expect(item.approvalIssue).toBeNull();
    expect(custom).toMatchObject({ approved: false, approvalStatus: 'NEEDS_EVIDENCE' });
    const unclear = { ...fixture, benefitDirection: 'MANUAL' };
    expect(classifyNumericChoices(unclear).every(({ grade }) => grade === null)).toBe(true);
    expect(numericApprovalIssue(unclear)).toBe('direction');
    expect(numericApprovalIssue({ ...fixture, evidence: '' })).toBe('evidence');
    const duplicate = {
      ...fixture,
      options: [fixture.options[0], fixture.options[1], { ...fixture.options[2], label: '90일' }],
    };
    expect(numericApprovalIssue({ ...duplicate, options: classifyNumericChoices(duplicate) })).toBe(
      'duplicateChoice',
    );
  });

  it('requires a selected answer and ignores choices outside the current question', () => {
    const reviewId = 'test-no-choice';
    updateNumericReview(reviewId, { selection: [1], drafts: { 1: { correctOptionId: null } } });
    approveNumericQuestion(reviewId, 1);
    selectNumericAnswer(reviewId, 1, 'Q2_OPT_1');
    expect(numericQuestionsFor(getNumericReview(reviewId))[0]).toMatchObject({
      approved: false,
      correctOptionId: null,
      approvalIssue: 'reference',
    });
    selectNumericAnswer(reviewId, 1, 'Q1_OPT_3');
    approveNumericQuestion(reviewId, 1);
    expect(numericQuestionsFor(getNumericReview(reviewId))[0]).toMatchObject({
      approved: true,
      recommendedOptionId: 'Q1_OPT_1',
      correctOptionId: 'Q1_OPT_3',
    });
  });

  it('preserves historical snapshots with explicitly recorded manual grading', () => {
    expect(classifyNumericOption(30, 90, 'LOWER_IS_BETTER')).toBe('CRITICAL_INCORRECT');
    expect(classifyNumericOption(180, 90, 'LOWER_IS_BETTER')).toBe('INCORRECT');
    expect(classifyNumericOption(7, 10, 'HIGHER_IS_BETTER')).toBe('INCORRECT');
    expect(classifyNumericOption(7, 10, 'MANUAL')).toBeNull();
    const item = {
      ...numericQuestions[0],
      benefitDirection: 'MANUAL',
      options: numericQuestions[0].options.map((option) =>
        option.grade === 'CORRECT' ? option : { ...option, grade: 'INCORRECT' },
      ),
    };
    expect(validateNumericItem(item)).toBeNull();
    expect(
      validateNumericItem({
        ...item,
        options: [item.options[0], item.options[1], { ...item.options[2], id: item.options[1].id }],
      }),
    ).toBe('optionIds');
    expect(
      validateNumericItem({
        ...item,
        options: [item.options[0], item.options[1], { ...item.options[2], reason: '' }],
      }),
    ).toBe('grades');
  });
});
