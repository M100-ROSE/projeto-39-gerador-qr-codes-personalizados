const dateTimeFormatter = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});

const dateFormatter = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

export function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return dateTimeFormatter.format(date).replace('.', '');
}

export function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return dateFormatter.format(date).replace('.', '');
}

export function formatRelative(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  const diff = Date.now() - date.getTime();
  if (diff < 0) return 'agora mesmo';
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'agora mesmo';
  if (minutes < 60) return `há ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `há ${hours} h`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'há 1 dia';
  if (days < 30) return `há ${days} dias`;
  return formatDate(date);
}

export function formatNumber(value) {
  const number = Number(value) || 0;
  return new Intl.NumberFormat('pt-BR').format(number);
}

export function shortenUrl(value, max = 44) {
  if (!value) return '';
  try {
    const parsed = new URL(value);
    const clean = `${parsed.hostname.replace(/^www\./, '')}${parsed.pathname === '/' ? '' : parsed.pathname}${parsed.search}`;
    if (clean.length <= max) return clean;
    return `${clean.slice(0, max - 1)}…`;
  } catch {
    return value.length > max ? `${value.slice(0, max - 1)}…` : value;
  }
}

export function deviceFromUserAgent(userAgent = '') {
  const ua = userAgent.toLowerCase();
  if (!ua) return 'Dispositivo não identificado';
  const mobile = /iphone|ipad|ipod/.test(ua) ? 'iPhone' : /android/.test(ua) ? 'Android' : /mobile/.test(ua) ? 'Celular' : 'Desktop';
  let browser = 'Navegador';
  if (ua.includes('edg/')) browser = 'Edge';
  else if (ua.includes('opr/') || ua.includes('opera')) browser = 'Opera';
  else if (ua.includes('chrome/') && !ua.includes('edg/')) browser = 'Chrome';
  else if (ua.includes('firefox/')) browser = 'Firefox';
  else if (ua.includes('safari/')) browser = 'Safari';
  return `${mobile} · ${browser}`;
}

export function normalizeQr(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = String(raw.id ?? raw._id ?? '');
  if (!id) return null;
  const totalScans = Number(raw.totalScans ?? raw.total_scans ?? raw.scans ?? 0) || 0;
  return {
    id,
    url: raw.url || raw.destino || '',
    cor: (raw.cor || '#000000').toUpperCase(),
    fundo: (raw.fundo || '#FFFFFF').toUpperCase(),
    temLogo: Boolean(raw.temLogo ?? raw.tem_logo ?? raw.logo),
    logo: raw.logo || null,
    shortCode: raw.shortCode || raw.short_code || id.slice(0, 6).toUpperCase(),
    criadoEm: raw.criadoEm || raw.criado_em || new Date().toISOString(),
    totalScans,
    ultimoScanEm: raw.ultimoScanEm || raw.ultimo_scan_em || null,
  };
}

export function normalizeQrList(payload) {
  const list = Array.isArray(payload) ? payload : payload?.itens || payload?.items || payload?.qrcodes || [];
  return list.map(normalizeQr).filter(Boolean);
}

export function normalizeScan(raw) {
  if (!raw || typeof raw !== 'object') return null;
  return {
    id: String(raw.id ?? raw.scan_id ?? `${raw.quando || Date.now()}-${Math.random().toString(16).slice(2, 6)}`),
    quando: raw.quando || raw.data || raw.criadoEm || raw.timestamp || new Date().toISOString(),
    origem: raw.origem || raw.ip || raw.local || 'origem desconhecida',
    userAgent: raw.userAgent || raw.user_agent || '',
  };
}

export function normalizeScans(payload) {
  const list = Array.isArray(payload) ? payload : payload?.scans || payload?.itens || [];
  const items = list.map(normalizeScan).filter(Boolean);
  const total = Number(payload?.total ?? payload?.totalScans ?? items.length) || items.length;
  return {
    items,
    total,
    ultimoScanEm: payload?.ultimoScanEm || items[0]?.quando || null,
  };
}

export function relativeLuminance(hex) {
  let clean = String(hex || '').replace('#', '');
  if (clean.length === 3) clean = clean.split('').map((c) => c + c).join('');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return 0;
  const channels = [0, 2, 4].map((offset) => parseInt(clean.slice(offset, offset + 2), 16) / 255);
  const [r, g, b] = channels.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(hexA, hexB) {
  const a = relativeLuminance(hexA);
  const b = relativeLuminance(hexB);
  const lighter = Math.max(a, b);
  const darker = Math.min(a, b);
  return (lighter + 0.05) / (darker + 0.05);
}
