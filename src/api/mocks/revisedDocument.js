export async function getMockRevisedContext({ reviewId, scenario }) {
  if (scenario === 'load-error') throw { code: 'EXPERIMENT_NOT_FOUND' };
  return {
    available: true,
    productName: '엔젤New암치료',
    original: {
      documentId: `mock-${reviewId}-original`,
      name: '엔젤New암치료_설명서_V1.pdf',
      size: 2202010,
    },
    nextVersion: scenario === 'versions' ? 3 : 2,
  };
}
