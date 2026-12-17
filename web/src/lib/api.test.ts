import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError, refreshSession, setAccessToken } from './api';

const fetchMock = vi.fn();

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const session = { accessToken: 'new-token', user: { id: 'u1', name: 'Alice', email: 'a@b.com' } };

/** The headers of the Nth fetch call (0 = first). */
const headersOf = (call: number) =>
  (fetchMock.mock.calls[call][1] as RequestInit).headers as Record<string, string>;
const urlOf = (call: number) => String(fetchMock.mock.calls[call][0]);

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  setAccessToken(null);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('api requests', () => {
  it('sends JSON with cookies and no Authorization header when logged out', async () => {
    fetchMock.mockResolvedValueOnce(json(200, { ok: true }));

    await api.post('/api/sites', { name: 'Shop' });

    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect(urlOf(0)).toContain('/api/sites');
    expect(init.method).toBe('POST');
    expect(init.credentials).toBe('include'); // lets the browser send the refresh cookie
    expect(init.body).toBe(JSON.stringify({ name: 'Shop' }));
    expect(headersOf(0)['Content-Type']).toBe('application/json');
    expect(headersOf(0)).not.toHaveProperty('Authorization');
  });

  it('sends the access token as a Bearer header once it is set', async () => {
    setAccessToken('abc');
    fetchMock.mockResolvedValueOnce(json(200, {}));

    await api.get('/api/sites');

    expect(headersOf(0).Authorization).toBe('Bearer abc');
  });

  it('returns undefined for 204 No Content', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 204 }));
    await expect(api.delete('/api/sites/1')).resolves.toBeUndefined();
  });

  it("throws an ApiError with the API's message and field details", async () => {
    fetchMock.mockResolvedValueOnce(
      json(400, {
        error: { message: 'Validation failed', details: [{ path: 'url', message: 'Bad URL' }] },
      }),
    );

    const error = await api.post('/api/sites', {}).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 400,
      message: 'Validation failed',
      details: [{ path: 'url', message: 'Bad URL' }],
    });
  });

  it('explains when the server cannot be reached', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));

    await expect(api.get('/api/sites')).rejects.toMatchObject({
      status: 0,
      message: 'Cannot reach the server. Is the API running?',
    });
  });
});

describe('expired access token', () => {
  it('refreshes the session once and replays the request with the new token', async () => {
    setAccessToken('expired');
    fetchMock
      .mockResolvedValueOnce(json(401, { error: { message: 'Invalid or expired access token' } }))
      .mockResolvedValueOnce(json(200, session)) // POST /api/auth/refresh
      .mockResolvedValueOnce(json(200, { sites: [] })); // the replayed request

    const result = await api.get('/api/sites');

    expect(result).toEqual({ sites: [] });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(urlOf(1)).toContain('/api/auth/refresh');
    expect(headersOf(0).Authorization).toBe('Bearer expired');
    expect(headersOf(2).Authorization).toBe('Bearer new-token');
  });

  it('gives up with the 401 when the refresh fails (the user must log in again)', async () => {
    fetchMock
      .mockResolvedValueOnce(json(401, { error: { message: 'Invalid or expired access token' } }))
      .mockResolvedValueOnce(json(401, { error: { message: 'No session' } }));

    await expect(api.get('/api/sites')).rejects.toMatchObject({ status: 401 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('does not loop: a second 401 after a successful refresh is an error', async () => {
    fetchMock
      .mockResolvedValueOnce(json(401, { error: { message: 'nope' } }))
      .mockResolvedValueOnce(json(200, session))
      .mockResolvedValueOnce(json(401, { error: { message: 'still nope' } }));

    await expect(api.get('/api/sites')).rejects.toMatchObject({
      status: 401,
      message: 'still nope',
    });
    expect(fetchMock).toHaveBeenCalledTimes(3); // original, refresh, one replay, then stop
  });

  it("does not try to refresh after a failed login: a 401 there means 'wrong password'", async () => {
    fetchMock.mockResolvedValueOnce(json(401, { error: { message: 'Invalid email or password' } }));

    await expect(
      api.post(
        '/api/auth/login',
        { email: 'a@b.com', password: 'x' },
        { retryOnUnauthorized: false },
      ),
    ).rejects.toMatchObject({ status: 401, message: 'Invalid email or password' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('refreshSession', () => {
  it('shares one request between simultaneous calls (refresh tokens work only once)', async () => {
    fetchMock.mockImplementation(async () => json(200, session)); // a fresh Response per call

    const [a, b] = await Promise.all([refreshSession(), refreshSession()]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(a).toEqual(session);
    expect(b).toEqual(session);
  });

  it('starts a fresh request once the previous one has finished', async () => {
    fetchMock.mockImplementation(async () => json(200, session)); // a fresh Response per call

    await refreshSession();
    await refreshSession();

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('returns null (not an error) when there is no valid session', async () => {
    fetchMock.mockResolvedValueOnce(json(401, { error: { message: 'No session' } }));
    await expect(refreshSession()).resolves.toBeNull();
  });

  it('returns null when the server cannot be reached', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await expect(refreshSession()).resolves.toBeNull();
  });
});
