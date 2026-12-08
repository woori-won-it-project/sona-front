import { createMockReExperimentApi } from './reExperiment';
import { createMockAnalysisReportApi } from './analysisReport';
import { getNumericReview, startNumericRun, updateNumericReview } from './numericReview';
import { inspectRevisedFile } from '@/pages/revisedDocumentState';

export async function getMockRevisedContext({ reviewId, experimentId, scenario, ...options }) {
  if (scenario === 'numeric') {
    const review = getNumericReview(reviewId);
    const run = review.runs[experimentId];
    if (run?.status !== 'COMPLETED') throw { code: 'EXPERIMENT_NOT_FOUND' };
    const guide = review.documents?.find((document) => document.documentType === 'PRODUCT_GUIDE');
    return {
      available: true,
      original: {
        name: run.document ?? '가상 암 주요치료비 상품설명서.pdf',
        size: run.version === 1 ? guide?.fileSize : review.revised?.size,
      },
      baseline: { roundNumber: run.version, documentVersion: run.version },
      nextVersion: run.version === 1 ? 2 : null,
    };
  }
  if (scenario === 'load-error') throw { code: 'EXPERIMENT_NOT_FOUND' };
  const parent = createMockAnalysisReportApi({ scenario, ...options }).getRerun({
    reviewId,
    experimentId,
  });
  return {
    available: true,
    productName: '엔젤New암치료',
    original: {
      documentId: `mock-${reviewId}-original`,
      name: '엔젤New암치료_설명서_V1.pdf',
      size: 2202010,
    },
    baseline: { roundNumber: 1, documentVersion: 1 },
    nextVersion: parent ? Number(parent.documentVersion) + 1 : scenario === 'versions' ? 3 : 2,
  };
}

export async function startMockRevisedDocument({
  reviewId,
  experimentId,
  scenario,
  file,
  personaSource,
  personaScenario,
  storage,
  now,
}) {
  if (!/^[1-9]\d*$/.test(reviewId) || !/^[1-9]\d*$/.test(experimentId)) {
    throw { code: 'REVISION_CONTEXT_MISMATCH' };
  }
  const options = { scenario, personaSource, personaScenario, storage, now };
  const { nextVersion } = await getMockRevisedContext({ reviewId, experimentId, ...options });
  const validation = await inspectRevisedFile(file);
  if (validation.state !== 'unverified') throw validation;
  if (scenario === 'numeric') {
    if (nextVersion !== 2) throw { code: 'REVISION_CONTEXT_MISMATCH' };
    const review = getNumericReview(reviewId);
    if (!review.runs[2]) {
      updateNumericReview(reviewId, {
        revised: {
          filename: file.name,
          size: file.size,
          questionIds: review.runs[1].questions.map((item) => item.questionId),
        },
      });
      if (!startNumericRun(reviewId, 2)) throw { code: 'EXPERIMENT_NOT_READY' };
    }
    return { reviewId, experimentId: '2', documentVersion: '2' };
  }
  if (scenario === 'no-document') throw { code: 'REVISED_DOCUMENT_REQUIRED' };
  const reruns = createMockReExperimentApi(scenario, { storage, now });
  const reports = createMockAnalysisReportApi(options);
  const alreadyStarted = reruns.listExperiments(reviewId);
  const documentVersion = String(nextVersion);
  const previous = alreadyStarted.find(
    (run) =>
      run.parentExperimentId === experimentId &&
      run.documentVersion === documentVersion &&
      reports.getRerun(run),
  );
  if (previous) return previous;
  let newId = `9${experimentId}`;
  while (alreadyStarted.some((run) => run.experimentId === newId)) newId = `9${newId}`;
  const scope = { reviewId, experimentId: newId, documentVersion };
  const snapshot = await reports.prepareRerun(scope, experimentId);
  return reruns.registerAndStart(scope, experimentId, snapshot);
}
