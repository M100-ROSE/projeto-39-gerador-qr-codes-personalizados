import { useId, useRef, useState } from 'react';
import { Icon, Spinner } from '../Icons.jsx';
import { contrastRatio } from '../format.js';

const CORES = [
  { nome: 'Uva', valor: '#6D4AFF' },
  { nome: 'Tinta', valor: '#0B0B12' },
  { nome: 'Oceano', valor: '#0B6BCB' },
  { nome: 'Floresta', valor: '#126B4E' },
  { nome: 'Cereja', valor: '#9B2242' },
  { nome: 'Coral', valor: '#E4572E' },
];

const FUNDOS = [
  { nome: 'Branco', valor: '#FFFFFF' },
  { nome: 'Marfim', valor: '#F4EFE4' },
];

const LOGO_MAX_BYTES = 150 * 1024;

function validarUrl(valor) {
  const texto = valor.trim();
  if (!texto) return 'Informe a URL de destino.';
  try {
    const parsed = new URL(texto);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return 'A URL precisa começar com http:// ou https://.';
    }
    if (!parsed.hostname.includes('.')) {
      return 'Informe um domínio válido, como exemplo.com.br.';
    }
    return '';
  } catch {
    return 'URL inválida. Exemplo: https://seusite.com.br/promo.';
  }
}

export default function QrForm({ onSubmit, creating, disabled }) {
  const baseId = useId();
  const urlRef = useRef(null);
  const fileRef = useRef(null);

  const [url, setUrl] = useState('');
  const [cor, setCor] = useState(CORES[0].valor);
  const [fundo, setFundo] = useState(FUNDOS[0].valor);
  const [logoMode, setLogoMode] = useState('none');
  const [logoData, setLogoData] = useState('');
  const [logoFileName, setLogoFileName] = useState('');
  const [logoText, setLogoText] = useState('');
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');

  const contraste = contrastRatio(cor, fundo);
  const contrasteBaixo = contraste < 4.5;

  const limparErro = (campo) => {
    setErrors((prev) => {
      if (!prev[campo]) return prev;
      const next = { ...prev };
      delete next[campo];
      return next;
    });
    setFormError('');
  };

  const selecionarArquivo = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const tiposPermitidos = ['image/png', 'image/jpeg', 'image/webp'];
    if (!tiposPermitidos.includes(file.type)) {
      setErrors((prev) => ({ ...prev, logo: 'Formato inválido. Envie uma imagem PNG, JPG ou WEBP.' }));
      event.target.value = '';
      return;
    }
    if (file.size > LOGO_MAX_BYTES) {
      setErrors((prev) => ({ ...prev, logo: 'A imagem deve ter no máximo 150 KB.' }));
      event.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setLogoData(String(reader.result || ''));
      setLogoFileName(file.name);
      limparErro('logo');
    };
    reader.onerror = () => {
      setErrors((prev) => ({ ...prev, logo: 'Não foi possível ler a imagem. Tente novamente.' }));
    };
    reader.readAsDataURL(file);
  };

  const removerLogo = () => {
    setLogoData('');
    setLogoFileName('');
    if (fileRef.current) fileRef.current.value = '';
    limparErro('logo');
  };

  const validar = () => {
    const next = {};
    const urlError = validarUrl(url);
    if (urlError) next.url = urlError;
    if (!/^#[0-9a-fA-F]{6}$/.test(cor)) next.cor = 'Escolha uma cor válida.';
    if (!/^#[0-9a-fA-F]{6}$/.test(fundo)) next.fundo = 'Escolha um fundo válido.';
    if (logoMode === 'image' && !logoData) next.logo = 'Envie uma imagem ou escolha outra opção de logo.';
    if (logoMode === 'text' && !logoText.trim()) next.logo = 'Digite até 3 letras para o monograma.';
    setErrors(next);
    return next;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError('');
    const next = validar();
    if (Object.keys(next).length > 0) {
      if (next.url) urlRef.current?.focus();
      return;
    }

    const logo = logoMode === 'image' ? logoData : logoMode === 'text' ? logoText.trim().toUpperCase() : null;
    const payload = { url: url.trim(), cor: cor.toUpperCase(), fundo: fundo.toUpperCase(), logo };

    const result = await onSubmit(payload);
    if (!result?.ok) {
      setFormError(result?.error || 'Não foi possível gerar o QR code. Tente novamente.');
      return;
    }
    setLogoMode('none');
    setLogoData('');
    setLogoFileName('');
    setLogoText('');
    setErrors({});
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleLogoMode = (mode) => {
    setLogoMode(mode);
    setErrors((prev) => {
      const next = { ...prev };
      delete next.logo;
      return next;
    });
  };

  return (
    <section className="panel form-panel" aria-labelledby={`${baseId}-titulo`}>
      <div className="panel-head">
        <div>
          <p className="eyebrow">Personalize</p>
          <h2 id={`${baseId}-titulo`}>Monte seu QR code</h2>
        </div>
        <span className="panel-index" aria-hidden="true">
          01
        </span>
      </div>

      <form className="qr-form" onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label htmlFor={`${baseId}-url`}>
            <Icon name="link" size={16} />
            URL de destino
          </label>
          <div className={`input-wrap ${errors.url ? 'has-error' : ''}`}>
            <span className="input-prefix" aria-hidden="true">
              <Icon name="globe" size={17} />
            </span>
            <input
              ref={urlRef}
              id={`${baseId}-url`}
              name="url"
              type="url"
              inputMode="url"
              autoComplete="url"
              placeholder="https://seusite.com.br/promo"
              value={url}
              onChange={(event) => {
                setUrl(event.target.value);
                limparErro('url');
              }}
              aria-invalid={Boolean(errors.url)}
              aria-describedby={`${baseId}-url-help${errors.url ? ` ${baseId}-url-error` : ''}`}
              required
            />
          </div>
          {errors.url ? (
            <p className="field-error" id={`${baseId}-url-error`} role="alert">
              <Icon name="alert" size={14} /> {errors.url}
            </p>
          ) : (
            <p className="field-hint" id={`${baseId}-url-help`}>
              Para onde o QR code leva quem escanear. Aceita links longos com parâmetros.
            </p>
          )}
        </div>

        <fieldset className="field">
          <legend>
            <Icon name="palette" size={16} />
            Cor do código
          </legend>
          <div className="swatch-row" role="group" aria-label="Cores predefinidas">
            {CORES.map((item) => {
              const ativo = cor.toUpperCase() === item.valor;
              return (
                <button
                  key={item.valor}
                  type="button"
                  className={`swatch ${ativo ? 'is-active' : ''}`}
                  style={{ '--swatch': item.valor }}
                  onClick={() => {
                    setCor(item.valor);
                    limparErro('cor');
                  }}
                  aria-pressed={ativo}
                  aria-label={`Cor ${item.nome}`}
                  title={item.nome}
                >
                  {ativo && <Icon name="check" size={15} strokeWidth={2.6} />}
                </button>
              );
            })}
            <label className="swatch swatch-custom" title="Escolher cor personalizada">
              <input
                type="color"
                value={cor}
                onChange={(event) => {
                  setCor(event.target.value.toUpperCase());
                  limparErro('cor');
                }}
                aria-label="Escolher cor personalizada"
              />
              <Icon name="plus" size={16} />
            </label>
          </div>
          <div className="swatch-meta">
            <span className="color-value">
              <span className="color-dot" style={{ background: cor }} aria-hidden="true" />
              <code>{cor.toUpperCase()}</code>
            </span>
            <span className="field-hint inline">A cor dos módulos do QR.</span>
          </div>
          {errors.cor && (
            <p className="field-error" role="alert">
              <Icon name="alert" size={14} /> {errors.cor}
            </p>
          )}
        </fieldset>

        <fieldset className="field">
          <legend>
            <Icon name="layers" size={16} />
            Fundo
          </legend>
          <div className="bg-options" role="group" aria-label="Cor de fundo">
            {FUNDOS.map((item) => {
              const ativo = fundo.toUpperCase() === item.valor;
              return (
                <button
                  key={item.valor}
                  type="button"
                  className={`bg-option ${ativo ? 'is-active' : ''}`}
                  onClick={() => {
                    setFundo(item.valor);
                    limparErro('fundo');
                  }}
                  aria-pressed={ativo}
                >
                  <span className="bg-chip" style={{ background: item.valor }} aria-hidden="true" />
                  {item.nome}
                  {ativo && <Icon name="check" size={14} strokeWidth={2.4} />}
                </button>
              );
            })}
          </div>
          {contrasteBaixo && (
            <p className="field-warning" role="status">
              <Icon name="alert" size={14} />
              Contraste baixo entre a cor e o fundo. Prefira tons mais escuros para facilitar a leitura.
            </p>
          )}
        </fieldset>

        <fieldset className="field">
          <legend>
            <Icon name="image" size={16} />
            Logo <span className="optional">(opcional)</span>
          </legend>
          <div className="segmented" role="group" aria-label="Tipo de logo">
            {[
              { id: 'none', label: 'Sem logo' },
              { id: 'image', label: 'Imagem' },
              { id: 'text', label: 'Monograma' },
            ].map((option) => (
              <button
                key={option.id}
                type="button"
                className={logoMode === option.id ? 'is-active' : ''}
                onClick={() => handleLogoMode(option.id)}
                aria-pressed={logoMode === option.id}
              >
                {option.label}
              </button>
            ))}
          </div>

          {logoMode === 'image' && (
            <div className="logo-upload-area">
              {logoData ? (
                <div className="logo-selected">
                  <img src={logoData} alt="Prévia do logo enviado" className="logo-thumb" />
                  <div className="logo-file">
                    <strong>{logoFileName || 'logo.png'}</strong>
                    <span>Imagem pronta para aplicar no centro do QR.</span>
                  </div>
                  <button type="button" className="icon-btn danger" onClick={removerLogo} aria-label="Remover logo">
                    <Icon name="trash" size={17} />
                  </button>
                </div>
              ) : (
                <label className={`upload-drop ${errors.logo ? 'has-error' : ''}`} htmlFor={`${baseId}-logo`}>
                  <span className="upload-icon" aria-hidden="true">
                    <Icon name="upload" size={20} />
                  </span>
                  <span className="upload-copy">
                    <strong>Enviar imagem</strong>
                    <span>PNG, JPG ou WEBP · até 150 KB</span>
                  </span>
                  <span className="btn btn-secondary btn-sm" aria-hidden="true">
                    Escolher arquivo
                  </span>
                </label>
              )}
              <input
                ref={fileRef}
                id={`${baseId}-logo`}
                type="file"
                className="sr-only"
                accept="image/png,image/jpeg,image/webp"
                onChange={selecionarArquivo}
                aria-describedby={errors.logo ? `${baseId}-logo-error` : undefined}
              />
              {errors.logo && (
                <p className="field-error" id={`${baseId}-logo-error`} role="alert">
                  <Icon name="alert" size={14} /> {errors.logo}
                </p>
              )}
            </div>
          )}

          {logoMode === 'text' && (
            <div className="monogram-area">
              <div className={`monogram-preview ${errors.logo ? 'has-error' : ''}`} aria-hidden="true">
                {logoText.trim().toUpperCase().slice(0, 3) || 'QR'}
              </div>
              <div className="monogram-input">
                <label htmlFor={`${baseId}-monograma`} className="sr-only">
                  Monograma (até 3 caracteres)
                </label>
                <input
                  id={`${baseId}-monograma`}
                  type="text"
                  value={logoText}
                  maxLength={3}
                  placeholder="Ex.: B"
                  autoComplete="off"
                  onChange={(event) => {
                    setLogoText(event.target.value.replace(/[^a-zA-ZÀ-ÿ0-9]/g, '').toUpperCase().slice(0, 3));
                    limparErro('logo');
                  }}
                  aria-invalid={Boolean(errors.logo)}
                  aria-describedby={`${baseId}-logo-error`}
                />
                <p className="field-hint">Até 3 letras ou números, aplicados no centro do QR.</p>
                {errors.logo && (
                  <p className="field-error" id={`${baseId}-logo-error`} role="alert">
                    <Icon name="alert" size={14} /> {errors.logo}
                  </p>
                )}
              </div>
            </div>
          )}

          {logoMode === 'none' && (
            <p className="field-hint">
              Sem logo, o QR fica mais limpo e mantém a área de leitura totalmente livre.
            </p>
          )}
        </fieldset>

        {formError && (
          <div className="form-alert" role="alert">
            <Icon name="alert" size={18} />
            <div>
              <strong>Não foi possível gerar</strong>
              <p>{formError}</p>
            </div>
          </div>
        )}

        <div className="form-actions">
          <button type="submit" className="btn btn-primary btn-lg" disabled={creating || disabled}>
            {creating ? <Spinner size={18} /> : <Icon name="sparkles" size={18} />}
            {creating ? 'Gerando QR code…' : 'Gerar QR code'}
          </button>
          <p className="form-footnote">
            <Icon name="shield" size={14} />
            Seu QR fica salvo na lista e pode ser testado na hora.
          </p>
        </div>
      </form>
    </section>
  );
}
