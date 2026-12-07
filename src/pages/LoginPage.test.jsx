import { fixture, render, control } from '../../test/workflowInteractionHarness';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import LoginPage from './LoginPage';

describe('사번 로그인', () => {
  beforeEach(() => {
    fixture.login = {
      submitLogin: vi.fn(),
      clearLoginError: vi.fn(),
      retryCsrf: vi.fn(),
    };
  });

  it('빈 값을 표시하고 첫 누락 입력에 포커스를 준 뒤 정규화한 사번을 제출한다', () => {
    const page = <LoginPage />;
    const focus = vi.fn();
    const namedItem = vi.fn(() => ({ focus }));
    const event = { preventDefault: vi.fn(), currentTarget: { elements: { namedItem } } };
    render(page);
    control('form').onSubmit(event);
    expect(render(page)).toContain('사번을 입력해 주세요.');
    expect(namedItem).toHaveBeenLastCalledWith('employeeNumber');
    expect(focus).toHaveBeenCalledOnce();
    control('input', 'employeeNumber').onChange({ target: { value: 'x1234-' } });
    render(page);
    control('form').onSubmit(event);
    expect(namedItem).toHaveBeenLastCalledWith('password');
    expect(fixture.login.submitLogin).not.toHaveBeenCalled();
    expect(render(page)).toContain('비밀번호를 입력해 주세요.');
    control('input', 'password').onChange({ target: { value: ' test password ' } });
    const html = render(page);
    expect(html).not.toContain('비밀번호를 입력해 주세요.');
    control('form').onSubmit(event);
    expect(fixture.login.submitLogin).toHaveBeenCalledWith({
      employeeNumber: '1234',
      password: ' test password ',
    });
  });

  it('로그인 연결 오류를 재시도하고 완료 시 비밀번호를 지운다', () => {
    const success = vi.fn();
    const page = <LoginPage onLoginSuccess={success} />;
    fixture.login.csrfPreparing = true;
    expect(render(page)).toContain('로그인 연결을 준비하고 있어요.');
    fixture.login.csrfPreparing = false;
    fixture.login.csrfError = '연결 실패';
    expect(render(page)).toContain('role="alert"><span');
    control('button', '다시 시도').onClick();
    expect(fixture.login.retryCsrf).toHaveBeenCalledOnce();
    fixture.login.csrfError = '';
    control('input', 'password').onChange({ target: { value: 'sample' } });
    fixture.login.pending = true;
    expect(render(page)).toContain('로그인 중…');
    expect(control('input', 'password').disabled).toBe(true);
    control('form').onSubmit({ preventDefault: vi.fn() });
    expect(fixture.login.submitLogin).not.toHaveBeenCalled();
    fixture.onLogin();
    fixture.login.pending = false;
    fixture.login.complete = true;
    expect(render(page)).toContain('로그인 완료');
    expect(control('input', 'password').value).toBe('');
    expect(success).toHaveBeenCalledWith(false);
  });
});
