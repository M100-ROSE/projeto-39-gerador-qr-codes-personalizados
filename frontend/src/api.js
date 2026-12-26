export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/+$/, '');

export class ApiError extends Error {
  constructor(message, status = 0, payload = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.payload = payload;
  }
}

export function isConnectionError(error) {
  return error instanceof ApiError && (error.status === 0 || error.status >= 500);
}

function extractMessage(payload, fallback) {
  if (!payload) return fallback;
  const { detail } = payload;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) {
    const messages = detail
      .map((item) => (typeof item === 'string' ? item : item?.msg))
      .filter(Boolean);
    if (messages.length) return messages.join(' ');
  }
  if (typeof payload.message === 'string') return payload.message;
  if (typeof payload.erro === 'string') return payload.erro;
  return fallback;
}

async function parseBody(response) {
  const type = response.headers.get('content-type') || '';
  if (response.status === 204) return null;
  if (type.includes('application/json')) {
    try {
      return await response.json();
    } catch {
      return null;
    }
  }
  const text = await response.text();
  return text || null;
}

async function request(path, { method = 'GET', body, timeout = 9000, responseType = 'json' } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);

  const headers = { Accept: 'application/json' };
  let payload;
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  try {
    const response = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: payload,
      signal: controller.signal,
    });

    if (!response.ok) {
      let errorPayload = null;
      try {
        errorPayload = responseType === 'blob' ? null : await parseBody(response);
      } catch {
        errorPayload = null;
      }
      throw new ApiError(
        extractMessage(errorPayload, `A API respondeu com erro ${response.status}.`),
        response.status,
        errorPayload,
      );
    }

    if (responseType === 'blob') {
      return await response.blob();
    }

    const data = await parseBody(response);
    return data;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error?.name === 'AbortError') {
      throw new ApiError('A API demorou para responder. Verifique se o backend está rodando.', 0);
    }
    throw new ApiError('Não foi possível conectar à API. Verifique se o backend está rodando.', 0);
  } finally {
    clearTimeout(timer);
  }
}

export function listarQrCodes() {
  return request('/api/qrcodes');
}

export function criarQrCode(dados) {
  return request('/api/qrcodes', { method: 'POST', body: dados });
}

export function obterImagemQr(id) {
  return request(`/api/qrcodes/${encodeURIComponent(id)}/imagem?formato=png&modulo=10`, {
    responseType: 'blob',
    timeout: 15000,
  });
}

export function listarScans(id) {
  return request(`/api/qrcodes/${encodeURIComponent(id)}/scans`);
}

export function testarRedirecionamento(id) {
  return request(`/api/redirect/${encodeURIComponent(id)}`, { method: 'POST' });
}
