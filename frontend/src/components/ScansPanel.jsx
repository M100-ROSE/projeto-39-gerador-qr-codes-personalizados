import { Icon, Spinner } from '../Icons.jsx';
import {
  deviceFromUserAgent,
  formatDateTime,
  formatNumber,
  formatRelative,
  shortenUrl,
} from '../format.js';

function isMobile(userAgent = '') {
  return /iphone|ipad|ipod|android|mobile/i.test(userAgent);
}

export default function ScansPanel({
  qr,
  scans,
  source,
  loading,
  error,
  onRefresh,
  onTest,
  testing,
}) {
  const total = qr ? Math.max(Number(scans.total) || 0, Number(qr.totalScans) || 0) : 0;
  const lastScan = scans.ultimoScanEm || qr?.ultimoScanEm || scans.items[0]?.quando || null;
  const isLive = source === 'api';

  return (
    <section className="panel scans-panel" id="scans" aria-labelledby="scans-titulo">
      <div className="panel-head">
        <div>
          <p className="eyebrow">Monitoramento</p>
          <h2 id="scans-titulo">Scans em tempo real</h2>
        </div>
        <div className="panel-head-actions">
          <span className={`chip ${isLive ? 'chip-live' : 'chip-warn'}`}>
            <span className={isLive ? 'live-dot' : 'demo-dot'} aria-hidden="true" />
            {isLive ? 'Ao vivo' : 'Demonstração'}
          </span>
          <button
            type="button"
            className="icon-btn"
            onClick={onRefresh}
            disabled={loading || !qr}
            aria-label="Atualizar scans do QR selecionado"
            title="Atualizar scans"
          >
            {loading ? <Spinner size={18} /> : <Icon name="refresh" size={18} />}
          </button>
        </div>
      </div>

      {!qr ? (
        <div className="empty-state scans-empty">
          <span className="empty-icon" aria-hidden="true">
            <Icon name="activity" size={28} />
          </span>
          <h3>Escolha um QR code para monitorar</h3>
          <p>Selecione um item em “Meus QR codes” para acompanhar a contagem e o histórico de scans.</p>
        </div>
      ) : (
        <>
          <div className="scan-summary">
            <div className="scan-total">
              <span className="scan-total-label">Total de scans</span>
              <strong>{formatNumber(total)}</strong>
              <span className="scan-total-sub">
                {qr.shortCode} · {shortenUrl(qr.url, 30)}
              </span>
            </div>
            <div className="scan-last">
              <span className="scan-last-icon" aria-hidden="true">
                <Icon name="clock" size={18} />
              </span>
              <div>
                <span className="scan-last-label">Último scan</span>
                <strong>{lastScan ? formatRelative(lastScan) : 'Aguardando o primeiro'}</strong>
                {lastScan && <span className="scan-last-date">{formatDateTime(lastScan)}</span>}
              </div>
            </div>
          </div>

          {error && (
            <div className="notice notice-warn" role="alert">
              <Icon name="alert" size={17} />
              <p>{error}</p>
              <button type="button" className="btn btn-secondary btn-sm" onClick={onRefresh}>
                Tentar de novo
              </button>
            </div>
          )}

          <div className="scan-list-head">
            <h3>Últimos scans</h3>
            <span className="muted">
              {isLive ? 'Atualização automática a cada 5 s' : 'Atualizado ao testar o redirecionamento'}
            </span>
          </div>

          {loading && scans.items.length === 0 && (
            <div className="timeline-skeleton" role="status" aria-live="polite">
              <span className="sr-only">Carregando scans…</span>
              {[0, 1, 2].map((index) => (
                <div className="skeleton-row" key={index}>
                  <div className="skeleton skeleton-dot" />
                  <div className="skeleton-row-text">
                    <div className="skeleton skeleton-line" style={{ width: '45%' }} />
                    <div className="skeleton skeleton-line" style={{ width: '65%' }} />
                  </div>
                </div>
              ))}
            </div>
          )}

          {!loading && scans.items.length === 0 && !error && (
            <div className="empty-state scans-empty-inner">
              <span className="empty-icon" aria-hidden="true">
                <Icon name="target" size={26} />
              </span>
              <h3>Nenhum scan registrado ainda</h3>
              <p>
                Clique em <strong>Testar redirecionamento</strong> na prévia para simular uma leitura ou escaneie o QR
                code com o celular.
              </p>
              <button type="button" className="btn btn-secondary btn-sm" onClick={onTest} disabled={testing}>
                {testing ? <Spinner size={15} /> : <Icon name="play" size={15} />}
                {testing ? 'Testando…' : 'Testar redirecionamento'}
              </button>
            </div>
          )}

          {scans.items.length > 0 && (
            <ol className="timeline" aria-label="Histórico de scans">
              {scans.items.slice(0, 12).map((scan, index) => (
                <li key={scan.id} className={`timeline-item ${index === 0 ? 'is-latest' : ''}`}>
                  <span className="timeline-marker" aria-hidden="true">
                    {isMobile(scan.userAgent) ? <Icon name="smartphone" size={15} /> : <Icon name="monitor" size={15} />}
                  </span>
                  <div className="timeline-content">
                    <div className="timeline-top">
                      <strong>{deviceFromUserAgent(scan.userAgent)}</strong>
                      <time dateTime={scan.quando} title={formatDateTime(scan.quando)}>
                        {formatRelative(scan.quando)}
                      </time>
                    </div>
                    <div className="timeline-bottom">
                      <span>
                        <Icon name="globe" size={13} /> {scan.origem}
                      </span>
                      {index === 0 && <span className="mini-tag mini-tag-live">mais recente</span>}
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          )}

          {scans.items.length > 0 && scans.updatedAt && (
            <p className="scan-footnote">
              <Icon name="info" size={14} />
              {source === 'api'
                ? 'Os dados são consultados diretamente na API.'
                : 'Histórico de demonstração salvo localmente neste navegador.'}{' '}
              Atualizado {formatRelative(scans.updatedAt)}.
            </p>
          )}
        </>
      )}
    </section>
  );
}
