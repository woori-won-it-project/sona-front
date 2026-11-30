import { createMockReExperimentApi } from './reExperiment';
import { createMockAnalysisReportApi } from './analysisReport';
import { inspectRevisedFile } from '@/pages/revisedDocumentState';

export async function getMockRevisedContext({ reviewId, experimentId, scenario, ...options }) {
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
