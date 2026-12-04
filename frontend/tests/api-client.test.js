import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const json = (status, data) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

async function loadApi() {
  vi.resetModules();
  vi.stubEnv('VITE_USE_MOCK', 'false');
  vi.stubEnv('VITE_API_URL', 'http://api.test');
  return import('../src/api.js');
}

beforeEach(() => localStorage.clear());

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('sesiune', () => {
  it('salveaza, citeste si sterge sesiunea', async () => {
    const { clearSession, getSession, saveSession } = await loadApi();
    expect(getSession()).toBeNull();
    saveSession({ token: 't', user: { id: 1 } });
    expect(getSession()).toEqual({ token: 't', user: { id: 1 } });
    clearSession();
    expect(getSession()).toBeNull();
  });

  it('ignora o sesiune stricata', async () => {
    const { getSession } = await loadApi();
    localStorage.setItem('tasknest.session', '{nu e json');
    expect(getSession()).toBeNull();
  });
});

describe('api', () => {
  it('trimite tokenul si corpul JSON catre adresa din VITE_API_URL', async () => {
    const { api, saveSession } = await loadApi();
    saveSession({ token: 'abc', user: { id: 1 } });
    const fetchMock = vi.fn().mockResolvedValue(json(200, { ok: true }));
    vi.stubGlobal('fetch', fetchMock);

    const result = await api('/api/lists', { method: 'POST', body: { name: 'Casa' } });

    expect(result).toEqual({ ok: true });
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('http://api.test/api/lists');
    expect(options.method).toBe('POST');
    expect(options.headers.Authorization).toBe('Bearer abc');
    expect(options.headers['Content-Type']).toBe('application/json');
    expect(options.body).toBe(JSON.stringify({ name: 'Casa' }));
  });

  it('nu trimite antet de autentificare fara sesiune', async () => {
    const { api } = await loadApi();
    const fetchMock = vi.fn().mockResolvedValue(json(200, []));
    vi.stubGlobal('fetch', fetchMock);

    await api('/api/auth/login');

    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBeUndefined();
  });

  it('intoarce null pentru 204', async () => {
    const { api } = await loadApi();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 204 })));
    expect(await api('/api/tasks/1', { method: 'DELETE' })).toBeNull();
  });

  it('arunca mesajul primit de la server', async () => {
    const { api } = await loadApi();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json(409, { message: 'Exista deja un cont cu acest e-mail.' })));
    await expect(api('/api/auth/register', { method: 'POST', body: {} })).rejects.toThrow(
      'Exista deja un cont cu acest e-mail.',
    );
  });

  it('foloseste un mesaj general cand raspunsul nu are corp JSON', async () => {
    const { api } = await loadApi();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('eroare', { status: 500 })));
    await expect(api('/api/stats')).rejects.toThrow('A aparut o eroare. Incearca din nou.');
  });

  it('explica cand serverul nu poate fi contactat', async () => {
    const { api } = await loadApi();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await expect(api('/api/stats')).rejects.toThrow('Nu am putut contacta serverul.');
  });

  it('apeleaza deconectarea la 401 cand exista sesiune', async () => {
    const { api, saveSession, setUnauthorizedHandler } = await loadApi();
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    saveSession({ token: 'expirat', user: { id: 1 } });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json(401, { message: 'x' })));

    await expect(api('/api/lists')).rejects.toThrow('Sesiunea a expirat.');
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('un 401 la login nu deconecteaza si pastreaza mesajul serverului', async () => {
    const { api, setUnauthorizedHandler } = await loadApi();
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json(401, { message: 'E-mail sau parola gresita.' })));

    await expect(api('/api/auth/login', { method: 'POST', body: {} })).rejects.toThrow('E-mail sau parola gresita.');
    expect(handler).not.toHaveBeenCalled();
  });
});
