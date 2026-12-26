import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as api from './api.js';
import * as mock from './mock.js';
import QrForm from './components/QrForm.jsx';
import QrPreview from './components/QrPreview.jsx';
import QrList from './components/QrList.jsx';
import ScansPanel from './components/ScansPanel.jsx';
import { Icon, Spinner } from './Icons.jsx';
import {
  formatNumber,
  normalizeQr,
  normalizeQrList,
  normalizeScan,
  normalizeScans,
  shortenUrl,
} from './format.js';

const EMPTY_SCANS = { items: [], total: 0, ultimoScanEm: null, updatedAt: null };

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export default function App() {
  const [items, setItems] = useState([]);
  const [source, setSource] = useState('checking');
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState('');
  const [selectedId, setSelectedId] = useState(null);

  const [creating, setCreating] = useState(false);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);

  const [scans, setScans] = useState(EMPTY_SCANS);
  const [scansLoading, setScansLoading] = useState(false);
  const [scansError, setScansError] = useState('');
  const [scansRefreshKey, setScansRefreshKey] = useState(0);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null);

  const [preview, setPreview] = useState({ url: null, loading: false, simulated: false, error: '' });
  const [previewNonce, setPreviewNonce] = useState(0);

  const selected = useMemo(() => items.find((item) => item.id === selectedId) || null, [items, selectedId]);

  const showToast = useCallback((message, tone = 'info') => {
    setToast({ message, tone, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 4800);
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, [toast]);

  const loadList = useCallback(
    async ({ notify = false } = {}) => {
      setListLoading(true);
      try {
        const payload = await api.listarQrCodes();
        const list = normalizeQrList(payload);
        setItems(list);
        setSource('api');
        setListError('');
        setSelectedId((prev) => (prev && list.some((item) => item.id === prev) ? prev : list[0]?.id || null));
        if (notify) showToast('Lista de QR codes atualizada.', 'success');
      } catch {
        const list = normalizeQrList(mock.mockListQrcodes());
        setItems(list);
        setSource('mock');
        setListError(
          `Não foi possível conectar à API em ${api.API_URL}. Exibindo dados de demonstração salvos neste navegador.`,
        );
        setSelectedId((prev) => (prev && list.some((item) => item.id === prev) ? prev : list[0]?.id || null));
        if (notify) showToast('Sem conexão com a API. Usando dados de demonstração.', 'warning');
      } finally {
        setListLoading(false);
      }
    },
    [showToast],
  );

  useEffect(() => {
    loadList();
  }, [loadList]);

  /* Scans: polling a cada 5 s na API ou leitura do mock local */
  useEffect(() => {
    if (!selectedId) {
      setScans(EMPTY_SCANS);
      setScansLoading(false);
      setScansError('');
      return undefined;
    }

    let cancelled = false;

    if (source === 'mock') {
      setScansLoading(true);
      setScansError('');
      const payload = mock.mockGetScans(selectedId);
      const timer = setTimeout(() => {
        if (cancelled) return;
        if (payload) {
          const normalized = normalizeScans(payload);
          setScans({ ...normalized, updatedAt: new Date().toISOString() });
        } else {
          setScans({ ...EMPTY_SCANS, updatedAt: new Date().toISOString() });
        }
        setScansLoading(false);
      }, 240);
      return () => {
        cancelled = true;
        clearTimeout(timer);
      };
    }

    if (source !== 'api') return undefined;

    setScans({ ...EMPTY_SCANS });
    setScansLoading(true);
    setScansError('');

    const fetchScans = async (first) => {
      try {
        const payload = await api.listarScans(selectedId);
        if (cancelled) return;
        const normalized = normalizeScans(payload);
        setScans({ ...normalized, updatedAt: new Date().toISOString() });
        setScansError('');
        setItems((prev) =>
          prev.map((item) =>
            item.id === selectedId
              ? {
                  ...item,
                  totalScans: normalized.total,
                  ultimoScanEm: normalized.ultimoScanEm || item.ultimoScanEm,
                }
              : item,
          ),
        );
      } catch (error) {
        if (cancelled) return;
        setScansError(
          first
            ? error.message
            : 'Não foi possível atualizar os scans agora. Mostrando os últimos dados recebidos.',
        );
      } finally {
        if (!cancelled && first) setScansLoading(false);
      }
    };

    fetchScans(true);
    const interval = setInterval(() => fetchScans(false), 5000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [selectedId, source, scansRefreshKey]);

  /* Prévia: imagem real da API ou ilustração local no modo demonstração */
  const previewKey = selected
    ? `${selected.id}|${selected.cor}|${selected.fundo}|${selected.temLogo ? '1' : '0'}|${source}`
    : '';

  useEffect(() => {
    if (source === 'checking') {
      setPreview({ url: null, loading: true, simulated: false, error: '' });
      return undefined;
    }

    const qr = items.find((item) => item.id === selectedId);
    if (!qr) {
      setPreview({ url: null, loading: false, simulated: false, error: '' });
      return undefined;
    }

    const fallbackUrl = mock.mockQrSvg(qr);

    if (source === 'mock') {
      setPreview({ url: fallbackUrl, loading: false, simulated: true, error: '' });
      return undefined;
    }

    let cancelled = false;
    let objectUrl = null;
    setPreview({ url: null, loading: true, simulated: false, error: '' });

    api
      .obterImagemQr(qr.id)
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setPreview({ url: objectUrl, loading: false, simulated: false, error: '' });
      })
      .catch((error) => {
        if (cancelled) return;
        setPreview({
          url: fallbackUrl,
          loading: false,
          simulated: true,
          error: error?.message || 'Falha ao carregar a imagem.',
        });
      });

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewKey, previewNonce, source]);

  const handleCreate = async (payload) => {
    setCreating(true);
    try {
      if (source === 'mock') {
        await delay(650);
        const created = normalizeQr(mock.mockCreateQr(payload));
        setItems((prev) => [created, ...prev]);
        setSelectedId(created.id);
        setTestResult(null);
        showToast('QR code criado no modo demonstração.', 'success');
        return { ok: true };
      }

      if (source !== 'api') {
        return { ok: false, error: 'Ainda estamos conectando à API. Tente novamente em instantes.' };
      }

      try {
        const raw = await api.criarQrCode(payload);
        const created = normalizeQr(raw);
        if (!created) throw new api.ApiError('A API respondeu em um formato inesperado.', 0);
        setItems((prev) => [created, ...prev]);
        setSelectedId(created.id);
        setTestResult(null);
        showToast('QR code criado com sucesso. A prévia já está pronta.', 'success');
        return { ok: true };
      } catch (error) {
        if (!api.isConnectionError(error)) {
          return { ok: false, error: error.message || 'Não foi possível gerar o QR code.' };
        }
        await delay(350);
        const created = normalizeQr(mock.mockCreateQr(payload));
        const merged = [created, ...items];
        mock.mockReplaceAll(merged);
        setSource('mock');
        setItems(merged);
        setSelectedId(created.id);
        setTestResult(null);
        setListError(
          `Sem conexão com a API em ${api.API_URL}. O painel passou para o modo demonstração com dados locais.`,
        );
        showToast('Sem conexão com a API: QR criado apenas no modo demonstração.', 'warning');
        return { ok: true };
      }
    } catch (error) {
      return { ok: false, error: error?.message || 'Não foi possível gerar o QR code. Tente novamente.' };
    } finally {
      setCreating(false);
    }
  };

  const handleTestRedirect = async () => {
    if (!selected || testing) return;
    const id = selected.id;
    setTesting(true);
    setTestResult(null);
    let simulated = source !== 'api';

    try {
      let result;
      if (source === 'api') {
        try {
          result = await api.testarRedirecionamento(id);
        } catch (error) {
          if (!api.isConnectionError(error)) throw error;
          mock.mockReplaceAll(items);
          result = mock.mockRecordScan(id);
          simulated = true;
          setSource('mock');
          setListError(
            `A API parou de responder em ${api.API_URL}. O painel passou para o modo demonstração com dados locais.`,
          );
          showToast('Sem conexão com a API: teste simulado no modo demonstração.', 'warning');
        }
      } else {
        await delay(520);
        result = mock.mockRecordScan(id);
      }

      if (!result) {
        throw new api.ApiError('QR code não encontrado para registrar o scan.', 404);
      }

      const quando = result.scan?.quando || new Date().toISOString();
      const scan = normalizeScan(result.scan) || {
        id: `local-${Date.now()}`,
        quando,
        origem: '127.0.0.1 · teste local',
        userAgent: '',
      };
      const totalScans = Number(result.totalScans) || (Number(selected.totalScans) || 0) + 1;

      setItems((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, totalScans, ultimoScanEm: quando } : item,
        ),
      );
      setScans((prev) => ({
        items: [scan, ...prev.items.filter((entry) => entry.id !== scan.id)].slice(0, 50),
        total: totalScans,
        ultimoScanEm: quando,
        updatedAt: new Date().toISOString(),
      }));
      setScansError('');
      setTestResult({
        url: result.url || selected.url,
        totalScans,
        simulated,
      });
      showToast(
        simulated ? 'Scan simulado registrado no modo demonstração.' : 'Redirecionamento testado e scan registrado.',
        'success',
      );
    } catch (error) {
      setTestResult({ error: error?.message || 'Não foi possível testar o redirecionamento.' });
      showToast(error?.message || 'Não foi possível testar o redirecionamento.', 'error');
    } finally {
      setTesting(false);
    }
  };

  const handleDownload = () => {
    if (!selected || !preview.url) {
      showToast('A prévia ainda não está pronta para download.', 'warning');
      return;
    }
    const extension = preview.simulated ? 'svg' : 'png';
    const link = document.createElement('a');
    link.href = preview.url;
    link.download = `qrcode-${selected.shortCode}.${extension}`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    showToast(
      preview.simulated
        ? 'Prévia ilustrativa baixada em SVG.'
        : 'Download do QR code iniciado.',
      'success',
    );
  };

  const handleCopy = async () => {
    if (!selected) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(selected.url);
      } else {
        const area = document.createElement('textarea');
        area.value = selected.url;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        const ok = document.execCommand('copy');
        area.remove();
        if (!ok) throw new Error('copy failed');
      }
      showToast('Link de destino copiado.', 'success');
    } catch {
      showToast('Não foi possível copiar o link. Copie manualmente pela URL exibida.', 'error');
    }
  };

  const totais = useMemo(() => {
    const totalScans = items.reduce((sum, item) => sum + (Number(item.totalScans) || 0), 0);
    const top = items.reduce(
      (best, item) => (!best || (Number(item.totalScans) || 0) > (Number(best.totalScans) || 0) ? item : best),
      null,
    );
    return { totalScans, top };
  }, [items]);

  const statusLabel =
    source === 'checking' ? 'Conectando…' : source === 'api' ? 'API conectada' : 'Modo demonstração';

  return (
    <div className="app-shell" id="top">
      <div className="bg-glow bg-glow-a" aria-hidden="true" />
      <div className="bg-glow bg-glow-b" aria-hidden="true" />
      <div className="bg-glow bg-glow-c" aria-hidden="true" />

      <header className="topbar">
        <div className="topbar-inner">
          <a href="#top" className="brand" aria-label="QR Studio — início">
            <span className="brand-mark" aria-hidden="true">
              <Icon name="qr" size={20} strokeWidth={2.2} />
            </span>
            <span className="brand-text">
              QR Studio <small>personalizados</small>
            </span>
          </a>

          <nav className="topnav" aria-label="Navegação principal">
            <a href="#criar">Criar</a>
            <a href="#meus-qr-codes">Meus QR codes</a>
            <a href="#scans">Scans</a>
          </nav>

          <div className="topbar-actions">
            <span
              className={`status-pill ${source === 'api' ? 'is-api' : source === 'mock' ? 'is-mock' : 'is-checking'}`}
              role="status"
            >
              {source === 'checking' ? (
                <Spinner size={13} />
              ) : (
                <span className={source === 'api' ? 'live-dot' : 'demo-dot'} aria-hidden="true" />
              )}
              {statusLabel}
            </span>
            <a href="#criar" className="btn btn-ghost btn-sm topbar-cta">
              <Icon name="plus" size={15} /> Novo QR
            </a>
          </div>
        </div>
      </header>

      <main>
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero-copy">
            <p className="eyebrow">
              <Icon name="sparkles" size={15} /> QR codes que trabalham por você
            </p>
            <h1 id="hero-title">
              Crie, personalize e <span className="highlight">acompanhe</span> cada scan.
            </h1>
            <p className="hero-lead">
              Dê a seu link uma identidade única: escolha a cor, aplique seu logo e veja em tempo real quantas pessoas
              estão escaneando. Tudo em um painel só.
            </p>
            <div className="hero-points">
              <span>
                <Icon name="palette" size={16} /> Cores e logo
              </span>
              <span>
                <Icon name="activity" size={16} /> Scans ao vivo
              </span>
              <span>
                <Icon name="shield" size={16} /> Download em PNG
              </span>
            </div>
          </div>

          <aside className="hero-board" aria-label="Resumo do painel">
            <div className="hero-board-head">
              <span>Resumo da coleção</span>
              <span className="hero-board-date">
                {new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' }).format(new Date()).replace('.', '')}
              </span>
            </div>
            <div className="hero-board-stats">
              <div>
                <strong>{source === 'checking' ? '—' : formatNumber(items.length)}</strong>
                <span>QR codes</span>
              </div>
              <div>
                <strong>{source === 'checking' ? '—' : formatNumber(totais.totalScans)}</strong>
                <span>scans no total</span>
              </div>
            </div>
            <div className="hero-top-qr">
              {totais.top ? (
                <>
                  <span className="hero-top-label">
                    <Icon name="zap" size={14} /> Mais escaneado
                  </span>
                  <div className="hero-top-row">
                    <span className="qr-code-badge">{totais.top.shortCode}</span>
                    <span className="hero-top-url">{shortenUrl(totais.top.url, 26)}</span>
                    <strong>{formatNumber(totais.top.totalScans)} scans</strong>
                  </div>
                </>
              ) : (
                <span className="hero-top-label">Crie seu primeiro QR code para começar.</span>
              )}
            </div>
          </aside>
        </section>

        <section className="workspace" id="criar" aria-label="Criar e visualizar QR code">
          <QrForm onSubmit={handleCreate} creating={creating} disabled={source === 'checking'} />
          <QrPreview
            qr={selected}
            preview={preview}
            onTest={handleTestRedirect}
            onDownload={handleDownload}
            onCopy={handleCopy}
            onRetryPreview={() => setPreviewNonce((value) => value + 1)}
            testing={testing}
            testResult={testResult}
            listLoading={listLoading && source === 'checking'}
          />
        </section>

        <section className="monitor" aria-label="Meus QR codes e scans">
          <QrList
            items={items}
            selectedId={selectedId}
            onSelect={(id) => {
              setSelectedId(id);
              setTestResult(null);
            }}
            loading={listLoading}
            source={source}
            listError={listError}
            onRefresh={() => loadList({ notify: true })}
          />
          <ScansPanel
            qr={selected}
            scans={scans}
            source={source}
            loading={scansLoading}
            error={scansError}
            onRefresh={() => setScansRefreshKey((value) => value + 1)}
            onTest={handleTestRedirect}
            testing={testing}
          />
        </section>
      </main>

      <footer className="site-footer">
        <div className="footer-brand">
          <span className="brand-mark small" aria-hidden="true">
            <Icon name="qr" size={16} strokeWidth={2.2} />
          </span>
          <span>QR Studio</span>
        </div>
        <p>Personalize, compartilhe e acompanhe. Seus QR codes, suas métricas.</p>
        <span className="footer-meta">React + Vite · API em {api.API_URL}</span>
      </footer>

      <div className="toast-region" aria-live="polite" aria-atomic="true">
        {toast && (
          <div key={toast.id} className={`toast toast-${toast.tone}`} role="status">
            <span className="toast-icon" aria-hidden="true">
              <Icon
                name={toast.tone === 'error' ? 'alert' : toast.tone === 'success' ? 'check' : 'info'}
                size={17}
                strokeWidth={2.2}
              />
            </span>
            <p>{toast.message}</p>
            <button type="button" className="toast-close" onClick={() => setToast(null)} aria-label="Fechar aviso">
              <Icon name="x" size={15} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
