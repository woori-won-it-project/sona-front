import client from './client';
import { documentRegistrationApi } from './documentRegistration';

/** 수정본 등록과 재실험 시작은 서버가 PDF 를 검사·저장하고 설명서 글을 만들어 일반 요청보다 오래 걸린다 */
const START_TIMEOUT = 120_000;

/**
 * 10 수정본 등록 화면 정보: 재실험 기준이 되는 실험이 이 검수의 것인지 리포트로 확인하고,
 * 기준 실험이 실제로 쓴 상품설명서(original)와 다음 버전 번호를 돌려준다.
 * 최신 문서를 보여 주면 수정본을 올린 뒤부터 V1 리포트에서도 최신 수정본이 원본처럼 보인다.
 */
export async function getRevisedDocumentContext({ reviewId, experimentId, signal }) {
  const [review, response, experiments] = await Promise.all([
    documentRegistrationApi.getReview({ reviewId, signal }),
    client.get(`/experiments/${encodeURIComponent(experimentId)}/report`, { signal }),
    // 기준 실험 문서 버전을 찾는 데만 쓴다. 못 읽어도 화면은 연다
    (async () => {
      const response = await client.get(`/reviews/${encodeURIComponent(reviewId)}/experiments`, {
        signal,
      });
      return Array.isArray(response?.data?.data) ? response.data.data : [];
    })().catch(() => []),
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
  const baseVersion = experiments.find(
    (row) => String(row.experimentId) === experimentId,
  )?.documentVersion;
  // 기준 실험의 문서를 못 찾으면(예전 응답) 최신 문서를 보이되, 라벨은 그 문서의 실제 버전으로 보인다
  const base = guides.find((guide) => guide.version === baseVersion) ?? latest;
  return {
    productName: review.title,
    available: true,
    original: {
      documentId: base.documentId,
      name: base.filename,
      size: base.fileSize,
      version: base.version,
    },
    nextVersion: latest.version + 1,
    participantCount: report.summary?.personaCount ?? null,
  };
}

export async function registerRevisedDocument({ reviewId, file, parentExperimentId, signal }) {
  const body = new FormData();
  body.append('documentType', 'PRODUCT_GUIDE');
  // 서버가 문서를 저장하기 전에 이 실험을 재실험 기준으로 쓸 수 있는지 먼저 본다 (sona-server#215)
  if (parentExperimentId != null) body.append('parentExperimentId', String(parentExperimentId));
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
 *
 * registered 를 주면 이미 등록한 문서로 재실험 시작만 다시 한다. 재실험 시작이 실패하면 오류에 등록한 문서를
 * registered 로 붙여 돌려준다. 다시 누를 때 같은 파일을 새 버전으로 또 올리지 않으려는 것이다 (sona-server#215)
 */
export async function startRevisedExperiment({
  reviewId,
  experimentId,
  file,
  participantCount,
  registered: alreadyRegistered,
}) {
  const registered =
    alreadyRegistered ??
    (await registerRevisedDocument({ reviewId, file, parentExperimentId: Number(experimentId) }));
  let started;
  try {
    const { data } = await client.post(
      `/reviews/${encodeURIComponent(reviewId)}/experiments`,
      { experimentType: 'RERUN', parentExperimentId: Number(experimentId) },
      { timeout: START_TIMEOUT },
    );
    started = data?.data;
  } catch (error) {
    throw withRegistered(error, registered);
  }
  if (!Number.isSafeInteger(started?.experimentId)) {
    throw { code: 'RERUN_START_UNCONFIRMED', registered };
  }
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

function withRegistered(error, registered) {
  if (error && typeof error === 'object' && Object.isExtensible(error)) {
    error.registered = registered;
    return error;
  }
  return { code: error?.code, status: error?.status, cause: error, registered };
}
