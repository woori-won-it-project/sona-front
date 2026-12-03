import { afterEach, expect, it, vi } from 'vitest';
import { loginMock, logoutMock } from './auth';
import { createMockReviewHomeApi } from './reviewHome';
import { createMockDocumentRegistrationApi } from './documentRegistration';
import { createMockAnalysisApi } from './analysisProgress';
import { createMockQuestionSelectionApi } from './questionSelection';
import { createMockDocumentRevisionApi } from './documentRevision';
import { startMockRevisedDocument } from './revisedDocument';
import { createMockExperimentComparison } from './experimentComparison';
import { getNumericExperimentReport, numericReportVersions } from './numericExperimentReport';
import { mockPersonaCatalog } from './personaCatalog';
import {
  approveNumericQuestion,
  getNumericReview,
  settleNumericRun,
  startNumericRun,
} from './numericReview';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('keeps one review through login, upload, analysis, approval, experiment, revision, rerun and comparison', async () => {
  vi.useFakeTimers();
  const entries = new Map();
  vi.stubGlobal('sessionStorage', {
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, value),
    removeItem: (key) => entries.delete(key),
  });
  const complete = async (promise) => {
    await vi.runAllTimersAsync();
    return promise;
  };
  await loginMock({ employeeNumber: '32403332', password: 'Example9!' });
  const pdf = (name) => new File(['%PDF-1.7\n%%EOF'], name, { type: 'application/pdf' });
  const documents = createMockDocumentRegistrationApi('numeric');
  const review = await complete(
    documents.createReview({
      files: { policy: pdf('sample-terms.pdf'), summary: pdf('sample-guide.pdf') },
      onProgress: () => {},
    }),
  );
  const { reviewId } = review;
  const analysis = createMockAnalysisApi();
  expect(await complete(analysis.start({ reviewId }))).toMatchObject({
    currentStep: 'QUESTION_SELECT',
  });
  const questions = createMockQuestionSelectionApi('numeric');
  const selected = [1, 2];
  expect(
    await complete(
      questions.confirm({ reviewId, questionIds: selected, signal: new AbortController().signal }),
    ),
  ).toMatchObject({ currentStep: 'ANSWER_APPROVE' });
  for (const id of selected) approveNumericQuestion(reviewId, id);
  const personas = mockPersonaCatalog.slice(0, 9).map(({ personaId }) => personaId);
  startNumericRun(reviewId, 1, personas, Date.now());
  await vi.advanceTimersByTimeAsync(3200);
  const first = settleNumericRun(reviewId, 1, Date.now());
  expect(first.status).toBe('COMPLETED');
  const scope = { reviewId: String(reviewId), experimentId: '1' };
  expect(getNumericExperimentReport(scope).roundNumber).toBe(1);
  const revision = createMockDocumentRevisionApi('numeric');
  const question = { ...scope, questionId: '1' };
  expect(
    (await revision.getContext(scope)).questions.map(({ questionId }) => questionId).sort(),
  ).toEqual(['1', '2']);
  const generated = await complete(revision.generate(question));
  expect(generated.suggestion.text).toBeTruthy();
  expect((await revision.getDetail(question)).suggestion.text).toBe(generated.suggestion.text);
  const run = await complete(
    startMockRevisedDocument({ ...scope, scenario: 'numeric', file: pdf('sample-guide-v2.pdf') }),
  );
  await vi.advanceTimersByTimeAsync(3200);
  expect(settleNumericRun(reviewId, 2, Date.now()).status).toBe('COMPLETED');
  expect(getNumericExperimentReport({ reviewId, experimentId: run.experimentId }).roundNumber).toBe(
    2,
  );
  expect(numericReportVersions(reviewId)).toHaveLength(2);
  const compare = createMockExperimentComparison('numeric');
  const result = await complete(
    compare({ reviewId: String(reviewId), baselineExperimentId: '1', targetExperimentId: '2' }),
  );
  expect(result.rows.map(({ questionId }) => Number(questionId))).toEqual(selected);
  expect(getNumericReview(reviewId).runs[1].questions).toEqual(
    getNumericReview(reviewId).runs[2].questions,
  );
  const home = await complete(createMockReviewHomeApi().list());
  expect(home.find((item) => item.reviewId === reviewId)).toMatchObject({
    currentStep: 'REPORT',
    status: 'COMPLETED',
  });
  expect(logoutMock()).toBe(true);
});
