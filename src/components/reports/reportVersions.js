export function availableReportVersions(versions, current) {
  const seen = new Set();
  return versions
    .filter((v) => {
      if (
        !v ||
        String(v.reviewId) !== String(current.reviewId) ||
        ['productId', 'documentFamilyId'].some(
          (key) => current[key] != null && String(v[key]) !== String(current[key]),
        ) ||
        v.status !== 'COMPLETED' ||
        !Number.isSafeInteger(v.roundNumber) ||
        v.roundNumber < 1 ||
        !/^[1-9]\d*$/.test(String(v.experimentId)) ||
        seen.has(String(v.experimentId))
      )
        return false;
      seen.add(String(v.experimentId));
      return true;
    })
    .sort((a, b) => a.roundNumber - b.roundNumber);
}

export function comparableReportVersions(versions, current) {
  return availableReportVersions(versions, current).filter(
    (v) =>
      v.roundNumber < current.roundNumber &&
      String(v.experimentId) !== String(current.experimentId),
  );
}
