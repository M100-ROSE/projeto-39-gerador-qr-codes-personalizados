import { Icon, Spinner } from '../Icons.jsx';
import { formatNumber, formatRelative, shortenUrl } from '../format.js';

function corDoIcone(hex) {
  const clean = (hex || '#000000').replace('#', '');
  if (clean.length !== 6) return '#FFFFFF';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminancia = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminancia > 0.62 ? '#0B0B12' : '#FFFFFF';
}

export default function QrList({
  items,
  selectedId,
  onSelect,
  loading,
  source,
  listError,
  onRefresh,
}) {
  const totalScans = items.reduce((sum, item) => sum + (Number(item.totalScans) || 0), 0);

  return (
    <section className="panel list-panel" id="meus-qr-codes" aria-labelledby="lista-titulo">
      <div className="panel-head">
        <div>
          <p className="eyebrow">Coleção</p>
          <h2 id="lista-titulo">Meus QR codes</h2>
        </div>
        <div className="panel-head-actions">
          <span className="count-chip">{items.length} {items.length === 1 ? 'código' : 'códigos'}</span>
          <button
            type="button"
            className="icon-btn"
            onClick={onRefresh}
            disabled={loading}
            aria-label="Atualizar lista de QR codes"
            title="Atualizar lista"
          >
            {loading ? <Spinner size={18} /> : <Icon name="refresh" size={18} />}
          </button>
        </div>
      </div>

      {source === 'mock' && listError && (
        <div className="notice notice-warn" role="status">
          <Icon name="info" size={17} />
          <p>{listError}</p>
        </div>
      )}

      {loading && items.length === 0 && (
        <div className="list-skeleton" role="status" aria-live="polite">
          <span className="sr-only">Carregando QR codes…</span>
          {[0, 1, 2].map((index) => (
            <div className="skeleton-row" key={index}>
              <div className="skeleton skeleton-tile" />
              <div className="skeleton-row-text">
                <div className="skeleton skeleton-line" style={{ width: '38%' }} />
                <div className="skeleton skeleton-line" style={{ width: '70%' }} />
              </div>
            </div>
          ))}
        </div>
      )}

      {!loading && items.length === 0 && (
        <div className="empty-state list-empty">
          <span className="empty-icon" aria-hidden="true">
            <Icon name="qr" size={28} />
          </span>
          <h3>Nenhum QR code cadastrado</h3>
          <p>Gere o primeiro código no formulário acima. Ele aparece aqui com a contagem de scans.</p>
          <a className="btn btn-primary btn-sm" href="#criar">
            <Icon name="plus" size={15} /> Criar meu primeiro QR
          </a>
        </div>
      )}

      {items.length > 0 && (
        <ul className="qr-list" aria-label="QR codes cadastrados">
          {items.map((item) => {
            const ativo = item.id === selectedId;
            const icone = corDoIcone(item.cor);
            return (
              <li key={item.id}>
                <button
                  type="button"
                  className={`qr-item ${ativo ? 'is-selected' : ''}`}
                  onClick={() => onSelect(item.id)}
                  aria-pressed={ativo}
                  aria-label={`Selecionar QR code ${item.shortCode}, ${formatNumber(item.totalScans)} scans`}
                >
                  <span className="qr-tile" style={{ background: item.cor, color: icone }} aria-hidden="true">
                    <Icon name="qr" size={22} strokeWidth={2} />
                  </span>
                  <span className="qr-item-main">
                    <span className="qr-item-top">
                      <span className="qr-item-code">{item.shortCode}</span>
                      {item.temLogo && <span className="mini-tag">logo</span>}
                    </span>
                    <span className="qr-item-url" title={item.url}>
                      {shortenUrl(item.url, 38)}
                    </span>
                    <span className="qr-item-meta">
                      <span>
                        <Icon name="clock" size={13} /> {formatRelative(item.criadoEm)}
                      </span>
                      <span>
                        <Icon name="activity" size={13} />{' '}
                        {item.ultimoScanEm ? `último ${formatRelative(item.ultimoScanEm)}` : 'sem scans'}
                      </span>
                    </span>
                  </span>
                  <span className="qr-item-side">
                    <span className="qr-scan-count">{formatNumber(item.totalScans)}</span>
                    <span className="qr-scan-label">scans</span>
                    <span className="qr-item-arrow" aria-hidden="true">
                      <Icon name="arrowRight" size={16} />
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {items.length > 0 && (
        <div className="list-footer">
          <span>
            <Icon name="activity" size={14} /> {formatNumber(totalScans)} scans acumulados na coleção
          </span>
          {source === 'mock' && <span className="muted">Dados salvos neste navegador</span>}
        </div>
      )}
    </section>
  );
}
