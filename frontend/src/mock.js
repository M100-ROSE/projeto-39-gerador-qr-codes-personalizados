import { contrastRatio } from './format.js';

const STORAGE_KEY = 'qr-studio:mock:v1';

const UA_IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const UA_ANDROID =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36';
const UA_WINDOWS =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
const UA_MAC =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15';

function isoMinutesAgo(minutes) {
  return new Date(Date.now() - minutes * 60000).toISOString();
}

function scan(minutes, origem, userAgent) {
  return {
    id: Math.random().toString(16).slice(2, 10),
    quando: isoMinutesAgo(minutes),
    origem,
    userAgent,
  };
}

function seed() {
  return {
    items: [
      {
        id: 'lp-bebel',
        url: 'https://bebel.dev/portfolio',
        cor: '#6D4AFF',
        fundo: '#FFFFFF',
        temLogo: true,
        logo: 'B',
        shortCode: 'BEBEL1',
        criadoEm: isoMinutesAgo(60 * 24 * 12),
        totalScans: 128,
        ultimoScanEm: isoMinutesAgo(4),
        scans: [
          scan(4, '189.34.12.8 · São Paulo', UA_IPHONE),
          scan(17, '201.17.88.4 · Rio de Janeiro', UA_ANDROID),
          scan(42, '177.92.10.33 · Curitiba', UA_WINDOWS),
          scan(95, '189.34.12.8 · São Paulo', UA_IPHONE),
          scan(180, '2804:14d:1 · Brasília', UA_ANDROID),
          scan(305, '187.45.201.9 · Recife', UA_MAC),
          scan(490, '201.17.88.4 · Rio de Janeiro', UA_ANDROID),
          scan(720, '189.34.12.8 · São Paulo', UA_IPHONE),
        ],
      },
      {
        id: 'menu-aurora',
        url: 'https://bistroaurora.com.br/menu',
        cor: '#0B6BCB',
        fundo: '#FFFFFF',
        temLogo: false,
        logo: null,
        shortCode: 'MENU26',
        criadoEm: isoMinutesAgo(60 * 24 * 30),
        totalScans: 64,
        ultimoScanEm: isoMinutesAgo(38),
        scans: [
          scan(38, '177.92.10.33 · Curitiba', UA_ANDROID),
          scan(126, '189.34.12.8 · São Paulo', UA_IPHONE),
          scan(260, '2804:14d:1 · Brasília', UA_ANDROID),
          scan(430, '187.45.201.9 · Recife', UA_IPHONE),
          scan(610, '201.17.88.4 · Rio de Janeiro', UA_WINDOWS),
        ],
      },
      {
        id: 'workshop-2026',
        url: 'https://bebel.dev/workshop',
        cor: '#9B2242',
        fundo: '#FFFFFF',
        temLogo: false,
        logo: null,
        shortCode: 'WORK26',
        criadoEm: isoMinutesAgo(60 * 24 * 5),
        totalScans: 21,
        ultimoScanEm: isoMinutesAgo(190),
        scans: [
          scan(190, '189.34.12.8 · São Paulo', UA_MAC),
          scan(410, '177.92.10.33 · Curitiba', UA_ANDROID),
          scan(880, '201.17.88.4 · Rio de Janeiro', UA_IPHONE),
        ],
      },
      {
        id: 'loja-inverno',
        url: 'https://lojaaurora.com.br/inverno?utm=qr',
        cor: '#126B4E',
        fundo: '#FFFFFF',
        temLogo: false,
        logo: 'LA',
        shortCode: 'INVERN',
        criadoEm: isoMinutesAgo(60 * 24 * 2),
        totalScans: 9,
        ultimoScanEm: isoMinutesAgo(640),
        scans: [
          scan(640, '2804:14d:1 · Brasília', UA_ANDROID),
          scan(910, '189.34.12.8 · São Paulo', UA_IPHONE),
        ],
      },
    ],
  };
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function load() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.items)) return parsed;
    }
  } catch {
    // localStorage indisponível: segue apenas em memória
  }
  const initial = seed();
  save(initial);
  return initial;
}

function save(data) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignora falha de armazenamento (modo privado etc.)
  }
}

function publicQr(item) {
  const { scans, ...rest } = item;
  return rest;
}

export function mockListQrcodes() {
  return load().items.map(publicQr);
}

export function mockCreateQr({ url, cor, fundo = '#FFFFFF', logo = null }) {
  const data = load();
  const id = `mock-${Math.random().toString(16).slice(2, 8)}`;
  const item = {
    id,
    url,
    cor: (cor || '#000000').toUpperCase(),
    fundo: (fundo || '#FFFFFF').toUpperCase(),
    temLogo: Boolean(logo),
    logo: logo || null,
    shortCode: id.replace('mock-', '').toUpperCase().padEnd(6, 'X').slice(0, 6),
    criadoEm: new Date().toISOString(),
    totalScans: 0,
    ultimoScanEm: null,
    scans: [],
  };
  data.items.unshift(item);
  save(data);
  return publicQr(item);
}

export function mockGetScans(id) {
  const data = load();
  const item = data.items.find((entry) => entry.id === id);
  if (!item) return null;
  return {
    qrcodeId: id,
    total: Number(item.totalScans) || 0,
    ultimoScanEm: item.ultimoScanEm || null,
    scans: clone(item.scans || []),
  };
}

export function mockRecordScan(id) {
  const data = load();
  const item = data.items.find((entry) => entry.id === id);
  if (!item) return null;
  const novo = {
    id: Math.random().toString(16).slice(2, 10),
    quando: new Date().toISOString(),
    origem: '127.0.0.1 · teste local',
    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'QR Studio (teste)',
  };
  item.scans = [novo, ...(item.scans || [])];
  item.totalScans = (Number(item.totalScans) || 0) + 1;
  item.ultimoScanEm = novo.quando;
  save(data);
  return {
    qrcodeId: id,
    url: item.url,
    shortCode: item.shortCode,
    totalScans: item.totalScans,
    redirecionar: true,
    scan: novo,
  };
}

export function mockReplaceAll(items) {
  const normalized = (items || []).map((item) => ({
    ...item,
    scans: Array.isArray(item.scans) ? item.scans : [],
  }));
  save({ items: normalized });
}

/* ------------------------------------------------------------------ */
/* Prévia ilustrativa de QR (não escaneável) para o modo demonstração  */
/* ------------------------------------------------------------------ */

function hashString(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function escapeXml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function mockQrSvg({ url = '', cor = '#000000', fundo = '#FFFFFF', logo = null }) {
  const n = 25;
  const quiet = 2;
  const total = n + quiet * 2;
  const fg = /^#[0-9a-fA-F]{6}$/.test(cor) ? cor : '#000000';
  const bg = /^#[0-9a-fA-F]{6}$/.test(fundo) ? fundo : '#FFFFFF';

  const matrix = Array.from({ length: n }, () => Array(n).fill(false));
  const reserved = Array.from({ length: n }, () => Array(n).fill(false));

  const reserveArea = (r0, c0, r1, c1) => {
    for (let r = Math.max(0, r0); r <= Math.min(n - 1, r1); r += 1) {
      for (let c = Math.max(0, c0); c <= Math.min(n - 1, c1); c += 1) {
        reserved[r][c] = true;
      }
    }
  };

  const placeFinder = (top, left) => {
    for (let r = 0; r < 7; r += 1) {
      for (let c = 0; c < 7; c += 1) {
        const border = r === 0 || r === 6 || c === 0 || c === 6;
        const center = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        matrix[top + r][left + c] = border || center;
      }
    }
    reserveArea(top - 1, left - 1, top + 7, left + 7);
  };

  placeFinder(0, 0);
  placeFinder(0, n - 7);
  placeFinder(n - 7, 0);

  // Padrão central reservado para o logo
  const logoStart = Math.floor((n - 7) / 2);
  reserveArea(logoStart, logoStart, logoStart + 6, logoStart + 6);

  // Timing patterns
  for (let i = 8; i < n - 8; i += 1) {
    matrix[6][i] = i % 2 === 0;
    matrix[i][6] = i % 2 === 0;
    reserved[6][i] = true;
    reserved[i][6] = true;
  }
  // Módulo escuro fixo
  matrix[n - 8][8] = true;
  reserved[n - 8][8] = true;

  let state = hashString(`${url}|${fg}|${bg}`) || 1;
  const random = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };

  for (let r = 0; r < n; r += 1) {
    for (let c = 0; c < n; c += 1) {
      if (reserved[r][c]) continue;
      matrix[r][c] = random() < 0.47;
    }
  }

  let path = '';
  for (let r = 0; r < n; r += 1) {
    for (let c = 0; c < n; c += 1) {
      if (matrix[r][c]) {
        path += `M${c + quiet} ${r + quiet}h1v1h-1z`;
      }
    }
  }

  const center = total / 2;
  let logoMarkup = '';
  if (logo && typeof logo === 'string' && logo.toLowerCase().startsWith('data:image/')) {
    logoMarkup = `
      <rect x="${center - 3.1}" y="${center - 3.1}" width="6.2" height="6.2" rx="1.3" fill="${bg}" stroke="${fg}" stroke-opacity="0.18" stroke-width="0.25"/>
      <image x="${center - 2.25}" y="${center - 2.25}" width="4.5" height="4.5" preserveAspectRatio="xMidYMid meet" href="${escapeXml(logo)}"/>
    `;
  } else if (logo && String(logo).trim()) {
    const label = escapeXml(String(logo).trim().slice(0, 3).toUpperCase());
    const textColor = contrastRatio(fg, '#FFFFFF') >= 3 ? '#FFFFFF' : '#0B0B12';
    logoMarkup = `
      <rect x="${center - 3.1}" y="${center - 3.1}" width="6.2" height="6.2" rx="1.6" fill="${fg}"/>
      <text x="${center}" y="${center + 1.1}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="2.9" fill="${textColor}">${label}</text>
    `;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges" role="img" aria-label="Prévia ilustrativa de QR code">
    <rect width="${total}" height="${total}" fill="${bg}"/>
    <path d="${path}" fill="${fg}"/>
    ${logoMarkup}
  </svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
