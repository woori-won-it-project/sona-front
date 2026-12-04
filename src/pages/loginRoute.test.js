import { describe, expect, it, vi } from 'vitest';
import { loginDestination, loginLoader, loginPathFor, safeReturnPath } from './loginRoute';

const request = (url) => new Request(url);

describe('login route (#113)', () => {
  it('sends a logged-in user to the review list', async () => {
    const client = { get: vi.fn().mockResolvedValue({ data: {} }) };
    const result = await loginLoader({
      request: request('http://localhost/login'),
      dev: false,
      client,
      mockSession: vi.fn(),
    });

    expect(result.status).toBe(302);
    expect(result.headers.get('Location')).toBe('/reviews');
    expect(client.get).toHaveBeenCalledWith('/reviews', expect.objectContaining({ timeout: 3000 }));
  });

  it('shows the login page when the session check fails', async () => {
    const client = { get: vi.fn().mockRejectedValue({ status: 401, code: 'UNAUTHORIZED' }) };
    const result = await loginLoader({
      request: request('http://localhost/login'),
      dev: false,
      client,
      mockSession: vi.fn(),
    });

    expect(result).toBeNull();
  });

  it('uses the mock session for ?mock=1 in development only', async () => {
    const client = { get: vi.fn() };
    const result = await loginLoader({
      request: request('http://localhost/login?mock=1'),
      dev: true,
      client,
      mockSession: async () => true,
    });

    expect(result.headers.get('Location')).toBe('/reviews?mock=1');
    expect(client.get).not.toHaveBeenCalled();
  });
});

describe('return to the progress screen after a session expires', () => {
  const origin = 'http://localhost:5173';

  it('keeps only same-site paths other than the login screen', () => {
    expect(safeReturnPath('/reviews/3/experiments/9/rerun/2?x=1#top', origin)).toBe(
      '/reviews/3/experiments/9/rerun/2?x=1#top',
    );
    for (const unsafe of [
      '//evil.example/x',
      '/\\evil.example',
      'https://evil.example/',
      'javascript:alert(1)',
      'personas/3',
      '/login?returnTo=/x',
      '/',
      null,
    ]) {
      expect(safeReturnPath(unsafe, origin), String(unsafe)).toBeNull();
    }
  });

  it('builds the login path with the current screen', () => {
    expect(loginPathFor({ origin, pathname: '/personas/3', search: '?a=1', hash: '' })).toBe(
      '/login?returnTo=%2Fpersonas%2F3%3Fa%3D1',
    );
    expect(loginPathFor({ origin, pathname: '/login', search: '', hash: '' })).toBe('/login');
  });

  it('goes back to returnTo after login, or to the review list', () => {
    expect(loginDestination('?returnTo=%2Fanalysis%2F5')).toBe('/analysis/5');
    expect(loginDestination('?returnTo=%2F%2Fevil.example')).toBe('/reviews');
    expect(loginDestination('')).toBe('/reviews');
    expect(loginDestination('?returnTo=%2Fanalysis%2F5', true)).toBe('/reviews?mock=1');
  });

  it('sends an already logged-in user straight to returnTo', async () => {
    const client = { get: vi.fn().mockResolvedValue({ data: {} }) };
    const result = await loginLoader({
      request: request('http://localhost/login?returnTo=%2Fpersonas%2F3'),
      dev: false,
      client,
      mockSession: vi.fn(),
    });
    expect(result.headers.get('Location')).toBe('/personas/3');
  });
});
