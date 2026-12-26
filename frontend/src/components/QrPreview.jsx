import { Icon, Spinner } from '../Icons.jsx';
import { formatDateTime, formatNumber, formatRelative, shortenUrl } from '../format.js';

export default function QrPreview({
  qr,
  preview,
  onTest,
  onDownload,
  onCopy,
  testing,
  testResult,
  listLoading,
  onRetryPreview,
}) {
  if (listLoading && !qr) {
    return (
      <section className="panel preview-panel" aria-busy="true" aria-label="Carregando prévia">
        <div className="panel-head">
          <div>
            <p className="eyebrow">Prévia</p>
            <h2>Seu QR code</h2>
          </div>
        </div>
        <div className="preview-skeleton">
          <div className="skeleton skeleton-square" />
          <div className="skeleton skeleton-line" style={{ width: '65%' }} />
          <div className="skeleton skeleton-line" style={{ width: '45%' }} />
        </div>
      </section>
    );
  }

  if (!qr) {
    return (
      <section className="panel preview-panel" aria-labelledby="preview-empty-title">
        <div className="panel-head">
          <div>
            <p className="eyebrow">Prévia</p>
            <h2 id="preview-empty-title">Seu QR code</h2>
          </div>
          <span className="panel-index" aria-hidden="true">
            02
          </span>
        </div>
        <div className="empty-state preview-empty">
          <span className="empty-icon" aria-hidden="true">
            <Icon name="qr" size={30} />
          </span>
          <h3>Nenhum QR code por aqui ainda</h3>
          <p>Crie o primeiro QR code no formulário ao lado ou escolha um item da lista para visualizar a prévia.</p>
          <a className="btn btn-secondary" href="#criar">
            <Icon name="plus" size={16} /> Criar QR code
          </a>
        </div>
      </section>
    );
  }

  const urlCurta = shortenUrl(qr.url, 46);

  return (
    <section className="panel preview-panel" aria-labelledby="preview-title">
      <div className="panel-head">
        <div>
          <p className="eyebrow">Prévia</p>
          <h2 id="preview-title">Seu QR code</h2>
        </div>
        <div className="preview-badges">
          {preview.simulated ? (
            <span className="chip chip-warn">Prévia ilustrativa</span>
          ) : (
            <span className="chip chip-live">
              <span className="live-dot" aria-hidden="true" /> Pronto para escanear
            </span>
          )}
        </div>
      </div>

      <div className="preview-body">
        <div className="preview-stage" style={{ '--qr-bg': qr.fundo }}>
          {preview.loading && (
            <div className="preview-loading" role="status" aria-live="polite">
              <Spinner size={26} />
              <span>Renderizando imagem…</span>
            </div>
          )}
          {!preview.loading && preview.url && (
            <img
              key={`${qr.id}-${preview.url.slice(-24)}`}
              src={preview.url}
              alt={`QR code ${qr.shortCode} apontando para ${qr.url}`}
              className="preview-image"
              width="320"
              height="320"
              draggable="false"
            />
          )}
          {!preview.loading && !preview.url && (
            <div className="preview-fallback" role="status">
              <Icon name="alert" size={22} />
              <span>Não foi possível carregar a imagem.</span>
              <button type="button" className="btn btn-secondary btn-sm" onClick={onRetryPreview}>
                <Icon name="refresh" size={15} /> Tentar novamente
              </button>
            </div>
          )}
          {!preview.loading && preview.url && (
            <span className="corner-tag" aria-hidden="true">
              {qr.shortCode}
            </span>
          )}
        </div>

        <div className="preview-info">
          <div className="preview-url-row">
            <span className="qr-code-badge">{qr.shortCode}</span>
            <span className="preview-url" title={qr.url}>
              {urlCurta}
            </span>
          </div>

          <dl className="preview-facts">
            <div>
              <dt>
                <span className="color-dot" style={{ background: qr.cor }} aria-hidden="true" />
                Cor
              </dt>
              <dd>
                <code>{qr.cor}</code>
              </dd>
            </div>
            <div>
              <dt>
                <Icon name="image" size={14} /> Logo
              </dt>
              <dd>{qr.temLogo ? 'Com logo' : 'Sem logo'}</dd>
            </div>
            <div>
              <dt>
                <Icon name="clock" size={14} /> Criado em
              </dt>
              <dd>{formatDateTime(qr.criadoEm)}</dd>
            </div>
            <div>
              <dt>
                <Icon name="chart" size={14} /> Scans
              </dt>
              <dd>
                {formatNumber(qr.totalScans)} · {qr.ultimoScanEm ? formatRelative(qr.ultimoScanEm) : 'nenhum ainda'}
              </dd>
            </div>
          </dl>

          {preview.simulated && (
            <p className="inline-note">
              <Icon name="info" size={15} />
              {preview.error
                ? 'A API não entregou a imagem real; exibindo uma prévia ilustrativa.'
                : 'Modo demonstração: esta é uma prévia ilustrativa. Com a API ativa, o QR escaneável é gerado pelo backend.'}
            </p>
          )}

          <div className="preview-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={onTest}
              disabled={testing || preview.loading}
            >
              {testing ? <Spinner size={17} /> : <Icon name="play" size={17} />}
              {testing ? 'Testando redirecionamento…' : 'Testar redirecionamento'}
            </button>
            <div className="preview-actions-row">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onDownload}
                disabled={preview.loading || !preview.url}
              >
                <Icon name="download" size={16} /> Baixar imagem
              </button>
              <button type="button" className="btn btn-secondary" onClick={onCopy}>
                <Icon name="copy" size={16} /> Copiar destino
              </button>
            </div>
          </div>

          <div aria-live="polite" className="test-result-region">
            {testResult && !testResult.error && (
              <div className={`test-result ${testResult.simulated ? 'is-simulated' : 'is-success'}`}>
                <span className="test-result-icon" aria-hidden="true">
                  <Icon name="check" size={18} strokeWidth={2.4} />
                </span>
                <div>
                  <strong>
                    {testResult.simulated ? 'Scan simulado com sucesso' : 'Redirecionamento registrado'}
                  </strong>
                  <p>
                    Destino: <span className="break-all">{testResult.url}</span>
                  </p>
                  <span className="test-result-meta">
                    Total de scans: {formatNumber(testResult.totalScans)}
                    {testResult.simulated ? ' · simulação local' : ' · registrado pela API'}
                  </span>
                </div>
              </div>
            )}
            {testResult?.error && (
              <div className="test-result is-error" role="alert">
                <span className="test-result-icon" aria-hidden="true">
                  <Icon name="alert" size={18} />
                </span>
                <div>
                  <strong>Falha no teste de redirecionamento</strong>
                  <p>{testResult.error}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
