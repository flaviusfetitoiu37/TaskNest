
import { mockFetch } from './mock/server.js';

const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:5000';

export const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false';

const send = USE_MOCK ? mockFetch : (url, options) => fetch(url, options);
const SESSION_KEY = 'tasknest.session';

let onUnauthorized = () => {};

export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler;
}

export function getSession() {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY));
  } catch {
    return null;
  }
}

export function saveSession(session) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function clearSession() {
  localStorage.removeItem(SESSION_KEY);
}

export async function api(path, { method = 'GET', body } = {}) {
  const session = getSession();
  const headers = {};

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (session) {
    headers.Authorization = `Bearer ${session.token}`;
  }

  let response;
  try {
    response = await send(API_URL + path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error('Nu am putut contacta serverul. Verifica daca backend-ul este pornit.');
  }

  if (response.status === 401 && session) {
    onUnauthorized();
    throw new Error('Sesiunea a expirat. Autentifica-te din nou.');
  }

  if (response.status === 204) {
    return null;
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(data?.message ?? 'A aparut o eroare. Incearca din nou.');
  }

  return data;
}
