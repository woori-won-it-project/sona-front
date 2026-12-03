import { describe, expect, it, vi } from 'vitest';
import { loginLoader } from './loginRoute';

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
