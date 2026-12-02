import client from './client';
import { personaExperimentApi } from './personaExperiment';

export async function getReExperiment({ experimentId, reviewId, participantCount, signal }) {
  const status = await personaExperimentApi.getExperiment({ experimentId, signal });
  if (status.status !== 'COMPLETED') return { ...status, participantCount };

  try {
    const { data } = await client.get(`/experiments/${encodeURIComponent(experimentId)}/report`, {
      signal,
    });
    const report = data.data;
    if (
      String(report.experimentId) !== experimentId ||
      String(report.reviewId) !== reviewId ||
      !(report.roundNumber > 1)
    ) {
      throw { code: 'RERUN_CONTEXT_MISMATCH' };
    }
    return { ...status, participantCount, resultsSaved: true };
  } catch (error) {
    if (!['REPORT_NOT_READY', 'EXPERIMENT_NOT_COMPLETED'].includes(error.code)) throw error;
    return { ...status, participantCount };
  }
}
