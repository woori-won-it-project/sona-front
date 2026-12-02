import client from './client';
import { documentRegistrationApi } from './documentRegistration';

/** 수정본 등록과 재실험 시작은 서버가 PDF 를 검사·저장하고 설명서 글을 만들어 일반 요청보다 오래 걸린다 */
const START_TIMEOUT = 120_000;

/**
 * 10 수정본 등록 화면 정보: 재실험 기준이 되는 실험이 이 검수의 것인지 리포트로 확인하고,
 * 지금 상품설명서 최신 버전(원본)과 다음 버전 번호를 돌려준다.
 */
export async function getRevisedDocumentContext({ reviewId, experimentId, signal }) {
  const [review, response] = await Promise.all([
    documentRegistrationApi.getReview({ reviewId, signal }),
    client.get(`/experiments/${encodeURIComponent(experimentId)}/report`, { signal }),
  ]);
  const report = response.data.data;
  if (String(report.reviewId) !== reviewId || String(report.experimentId) !== experimentId) {
    throw { code: 'REVISION_CONTEXT_MISMATCH' };
  }
  const guides = (review.documents ?? [])
    .filter(({ documentType }) => documentType === 'PRODUCT_GUIDE')
    .sort((a, b) => a.version - b.version);
  const latest = guides.at(-1);
  if (!latest || !Number.isSafeInteger(latest.version)) {
    return { productName: review.title, available: false };
  }
  return {
    productName: review.title,
    available: true,
    original: {
      documentId: latest.documentId,
      name: latest.filename,
      size: latest.fileSize,
      version: latest.version,
    },
    nextVersion: latest.version + 1,
    participantCount: report.summary?.personaCount ?? null,
  };
}

export async function registerRevisedDocument({ reviewId, file, signal }) {
  const body = new FormData();
  body.append('documentType', 'PRODUCT_GUIDE');
  body.append('files', file);
  const { data } = await client.post(`/reviews/${encodeURIComponent(reviewId)}/documents`, body, {
    signal,
    timeout: START_TIMEOUT,
  });
  if (
    !Number.isSafeInteger(data?.data?.documentId) ||
    data.data.documentId < 1 ||
    !Number.isSafeInteger(data.data.version) ||
    data.data.version < 2
  ) {
    throw { code: 'REGISTRATION_UNCONFIRMED' };
  }
  return data.data;
}

/**
 * 10 → 11: 수정본을 등록하고 이전 실험을 기준으로 재실험(RERUN)을 시작한다.
 * 11 화면은 돌려준 인계 정보(handoff)로 상태를 조회한다.
 */
export async function startRevisedExperiment({ reviewId, experimentId, file, participantCount }) {
  const registered = await registerRevisedDocument({ reviewId, file });
  const { data } = await client.post(
    `/reviews/${encodeURIComponent(reviewId)}/experiments`,
    { experimentType: 'RERUN', parentExperimentId: Number(experimentId) },
    { timeout: START_TIMEOUT },
  );
  const started = data?.data;
  if (!Number.isSafeInteger(started?.experimentId)) throw { code: 'RERUN_START_UNCONFIRMED' };
  return {
    experimentType: 'RERUN',
    reviewId: String(reviewId),
    experimentId: String(started.experimentId),
    documentVersion: String(registered.version),
    documentId: registered.documentId,
    parentExperimentId: String(experimentId),
    participantCount,
  };
}
