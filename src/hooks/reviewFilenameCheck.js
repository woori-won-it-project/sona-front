export function hasMatchingGuideFilename(reviews, filename) {
  return (
    Boolean(filename) &&
    Array.isArray(reviews) &&
    reviews.some(
      (review) => review?.documentType === 'PRODUCT_GUIDE' && review.filename === filename,
    )
  );
}

export function createReviewFilenameCheck(onChange) {
  let active;
  let selection;

  function current(attempt) {
    return (
      active === attempt &&
      selection?.canRegister &&
      attempt.key === selection.key &&
      attempt.summary === selection.summary &&
      attempt.policy === selection.policy
    );
  }

  function cancel(notify = true) {
    active?.controller.abort();
    active = undefined;
    if (notify) onChange(null);
  }

  async function submit(attempt) {
    if (!current(attempt)) return;
    attempt.confirming = false;
    onChange({ attempt, confirming: false });
    try {
      await selection.register();
    } finally {
      if (active === attempt) cancel();
    }
  }

  return {
    updateSelection(next) {
      selection = next;
      if (active && !current(active)) cancel();
    },
    cancel,
    async start(lookup) {
      if (active || !selection?.canRegister) return;
      const { key, summary, policy } = selection;
      const attempt = {
        key,
        summary,
        policy,
        controller: new AbortController(),
        confirming: false,
      };
      active = attempt;
      onChange({ attempt, confirming: false });
      try {
        await selection.checkPendingRegistration();
      } catch (error) {
        if (current(attempt)) selection.reportRegistrationFailure(error);
        if (active === attempt) cancel();
        return;
      }
      if (!current(attempt)) {
        if (active === attempt) cancel();
        return;
      }
      let matches;
      try {
        matches = await lookup({ signal: attempt.controller.signal, filename: summary.name });
      } catch {
        // The list is advisory. Registration keeps its own authorization and submission guards.
        matches = false;
      }
      if (!current(attempt)) {
        if (active === attempt) cancel();
        return;
      }
      if (matches) {
        attempt.confirming = true;
        onChange({ attempt, confirming: true });
      } else {
        await submit(attempt);
      }
    },
    async confirm() {
      if (!active?.confirming) return;
      if (current(active)) await submit(active);
      else cancel();
    },
  };
}
