import { describe, expect, it, vi } from 'vitest';
import {
  checkPendingRegistration,
  createRegistrationSubmission,
} from '@/pages/documentRegistrationState';
import { createReviewFilenameCheck, hasMatchingGuideFilename } from './reviewFilenameCheck';

function setup() {
  const register = vi.fn();
  const onChange = vi.fn();
  const selection = {
    key: 'documents',
    summary: { name: '가상 설명서.pdf' },
    policy: { name: '가상 약관.pdf' },
    canRegister: true,
    checkPendingRegistration: vi.fn(),
    reportRegistrationFailure: vi.fn(),
    register,
  };
  const check = createReviewFilenameCheck(onChange);
  check.updateSelection(selection);
  return { check, onChange, register, selection };
}

describe('review filename confirmation', () => {
  it('compares the exact original guide filename across review statuses', () => {
    const list = [
      { documentType: 'TERMS', filename: '약관.pdf' },
      { documentType: 'PRODUCT_GUIDE', filename: 'guide.pdf', status: 'COMPLETED' },
      { documentType: 'PRODUCT_GUIDE', filename: '다른 설명서.pdf', status: 'IN_PROGRESS' },
      { documentType: 'PRODUCT_GUIDE', filename: null },
    ];
    expect(hasMatchingGuideFilename(list, 'guide.pdf')).toBe(true);
    expect(hasMatchingGuideFilename(list, '다른 설명서.pdf')).toBe(true);
    expect(hasMatchingGuideFilename(list, 'Guide.pdf')).toBe(false);
    expect(hasMatchingGuideFilename(list, '약관.pdf')).toBe(false);
    expect(hasMatchingGuideFilename([], 'guide.pdf')).toBe(false);
  });

  it('checks once, preserves the selected files on cancel, and submits once on confirm', async () => {
    const { check, onChange, register, selection } = setup();
    const { summary, policy } = selection;
    const lookup = vi.fn().mockResolvedValue(true);
    await Promise.all([check.start(lookup), check.start(lookup)]);
    expect(lookup).toHaveBeenCalledTimes(1);
    expect(lookup.mock.calls[0][0].filename).toBe(summary.name);
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ confirming: true }));
    expect(register).not.toHaveBeenCalled();
    check.cancel();
    await check.confirm();
    expect(register).not.toHaveBeenCalled();
    expect(selection.summary).toBe(summary);
    expect(selection.policy).toBe(policy);

    await check.start(lookup);
    expect(lookup).toHaveBeenCalledTimes(2);
    await Promise.all([check.confirm(), check.confirm(), check.start(lookup)]);
    expect(register).toHaveBeenCalledTimes(1);
    expect(lookup).toHaveBeenCalledTimes(2);
  });

  it.each([false, new Error('list error')])(
    'registers when the lookup returns %s',
    async (result) => {
      const { check, onChange, register } = setup();
      const lookup = () =>
        result instanceof Error ? Promise.reject(result) : Promise.resolve(result);
      await check.start(lookup);
      expect(register).toHaveBeenCalledTimes(1);
      expect(onChange).not.toHaveBeenCalledWith(expect.objectContaining({ confirming: true }));
    },
  );

  it('blocks the persisted registration before reading the list and keeps unrelated scopes open', async () => {
    const scope = ['mock', 'lost-response-preflight'];
    const submission = createRegistrationSubmission(scope);
    const { check, selection, onChange, register } = setup();
    const files = {
      summary: { ...selection.summary, size: 100 },
      policy: { ...selection.policy, size: 80 },
    };
    const error = { code: 'ERR_NETWORK' };
    await expect(
      submission.submit({ files, createReview: vi.fn().mockRejectedValue(error) }),
    ).rejects.toBe(error);

    const reselected = { summary: { ...files.summary }, policy: { ...files.policy } };
    selection.checkPendingRegistration.mockImplementation(() =>
      checkPendingRegistration(scope, reselected),
    );
    const lookup = vi.fn().mockResolvedValue(true);
    await Promise.all([check.start(lookup), check.start(lookup)]);
    expect(selection.checkPendingRegistration).toHaveBeenCalledTimes(1);
    expect(selection.reportRegistrationFailure).toHaveBeenCalledExactlyOnceWith({
      code: 'REGISTRATION_PREVIOUS_ATTEMPT_UNCONFIRMED',
    });
    expect(onChange).not.toHaveBeenCalledWith(expect.objectContaining({ confirming: true }));
    expect(lookup).not.toHaveBeenCalled();
    expect(register).not.toHaveBeenCalled();
    await expect(checkPendingRegistration('server', reselected)).resolves.toBeUndefined();
    reselected.policy.size++;
    await expect(checkPendingRegistration(scope, reselected)).resolves.toBeUndefined();
  });

  it('reports a preparation failure without attempting either request', async () => {
    const { check, selection, register, onChange } = setup();
    const error = { code: 'REGISTRATION_GUARD_UNAVAILABLE' };
    selection.checkPendingRegistration.mockRejectedValue(error);
    const lookup = vi.fn();
    await check.start(lookup);
    expect(selection.reportRegistrationFailure).toHaveBeenCalledExactlyOnceWith(error);
    expect(lookup).not.toHaveBeenCalled();
    expect(register).not.toHaveBeenCalled();
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it('invalidates an active preflight when eligibility changes and allows a fresh click', async () => {
    const { check, selection, onChange, register } = setup();
    const preflight = Promise.withResolvers();
    selection.checkPendingRegistration.mockReturnValueOnce(preflight.promise);
    const lookup = vi.fn().mockResolvedValue(true);
    const pending = check.start(lookup);
    check.updateSelection({ ...selection, canRegister: false });
    expect(onChange).toHaveBeenLastCalledWith(null);
    check.updateSelection(selection);
    await check.start(lookup);
    preflight.resolve();
    await pending;
    expect(lookup).toHaveBeenCalledTimes(1);
    expect(register).not.toHaveBeenCalled();
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ confirming: true }));
  });

  it.each(['replacement', 'navigation'])(
    'ignores a preflight rejection after %s',
    async (change) => {
      const { check, selection, register } = setup();
      const preflight = Promise.withResolvers();
      selection.checkPendingRegistration.mockReturnValue(preflight.promise);
      const lookup = vi.fn();
      const pending = check.start(lookup);
      if (change === 'replacement') selection.summary = { ...selection.summary };
      else check.cancel(false);
      preflight.reject({ code: 'REGISTRATION_PREVIOUS_ATTEMPT_UNCONFIRMED' });
      await pending;
      expect(selection.reportRegistrationFailure).not.toHaveBeenCalled();
      expect(lookup).not.toHaveBeenCalled();
      expect(register).not.toHaveBeenCalled();
    },
  );

  it.each(['summary', 'policy', 'key', 'canRegister'])(
    'rejects a late result after %s changes',
    async (field) => {
      const { check, onChange, register, selection } = setup();
      const lookup = Promise.withResolvers();
      const pending = check.start(() => lookup.promise);
      await Promise.resolve();
      selection[field] = field === 'canRegister' ? false : { ...selection[field] };
      lookup.resolve(true);
      await pending;
      expect(onChange).toHaveBeenLastCalledWith(null);
      expect(register).not.toHaveBeenCalled();
    },
  );

  it('revalidates the selected file objects and eligibility at confirmation', async () => {
    const { check, register, selection } = setup();
    await check.start(async () => true);
    selection.policy = { ...selection.policy };
    await check.confirm();
    expect(register).not.toHaveBeenCalled();
    await check.start(async () => true);
    selection.canRegister = false;
    await check.confirm();
    await check.start(async () => true);
    expect(register).not.toHaveBeenCalled();
  });

  it('aborts on cleanup and ignores a result even if the lookup disregards its signal', async () => {
    const { check, onChange, register } = setup();
    const lookup = Promise.withResolvers();
    const read = vi.fn(() => lookup.promise);
    const pending = check.start(read);
    await Promise.resolve();
    check.cancel(false);
    expect(read.mock.calls[0][0].signal.aborted).toBe(true);
    lookup.resolve(false);
    await pending;
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(register).not.toHaveBeenCalled();
  });
});
