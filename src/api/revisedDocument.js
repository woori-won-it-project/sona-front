import client from './client';
import { documentRegistrationApi } from './documentRegistration';

export async function getRevisedDocumentContext({ reviewId, experimentId, signal }) {
  const [review, response] = await Promise.all([
    documentRegistrationApi.getReview({ reviewId, signal }),
    client.get(`/experiments/${encodeURIComponent(experimentId)}/report`, { signal }),
  ]);
  const report = response.data.data;
  if (String(report.reviewId) !== reviewId || String(report.experimentId) !== experimentId) {
    throw { code: 'REVISION_CONTEXT_MISMATCH' };
  }
  // Review documents are not proof of which document the initial run consumed.
  return { productName: review.productName, available: false };
}

export async function registerRevisedDocument({ reviewId, file, signal }) {
  const body = new FormData();
  body.append('documentType', 'PRODUCT_GUIDE');
  body.append('files', file);
  const { data } = await client.post(`/reviews/${encodeURIComponent(reviewId)}/documents`, body, {
    signal,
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
