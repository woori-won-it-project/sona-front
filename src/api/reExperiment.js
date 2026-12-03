import client from './client';
import { personaExperimentApi } from './personaExperiment';

/**
 * 11 실패한 재실험 다시 시도: 이미 올린 수정본과 같은 기준 실험으로 재실험(RERUN)을 새로 시작한다.
 * 실패한 재실험은 기준 실험 회차에 포함되지 않으므로 서버가 그대로 받아 준다.
 */
export async function restartRerun({ reviewId, parentExperimentId }) {
  const { data } = await client.post(
    `/reviews/${encodeURIComponent(reviewId)}/experiments`,
    { experimentType: 'RERUN', parentExperimentId: Number(parentExperimentId) },
    { timeout: 120_000 },
  );
  if (!Number.isSafeInteger(data?.data?.experimentId)) throw { code: 'RERUN_START_UNCONFIRMED' };
  return data.data;
}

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
