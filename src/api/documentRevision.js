import client from './client';

// The published report can validate ownership. Ordered questions, source excerpts,
// and per-question suggestion recovery need the revised backend contract.
export const documentRevisionApi = {
  async getContext({ reviewId, experimentId, signal }) {
    const { data } = await client.get(`/experiments/${encodeURIComponent(experimentId)}/report`, {
      signal,
    });
    if (
      String(data.data.reviewId) !== reviewId ||
      String(data.data.experimentId) !== experimentId
    ) {
      throw { code: 'REVISION_CONTEXT_MISMATCH' };
    }
    return { available: false };
  },
};
