# Backend — Gerador de QR Codes Personalizados

API FastAPI (Python) que gera QR codes com cores personalizadas, logo central e tracking de scans em tempo real (polling e SSE).

## Requisitos
- Python 3.11+ (testado em 3.14)

## Instalação e execução
```bash
cd backend
python -m venv .venv
.venv\Scripts\activate        # Windows (Linux: source .venv/bin/activate)
pip install -r requirements.txt
uvicorn app.main:app --reload --port %PORT%
```
Docs interativas em `http://localhost:8000/docs`.

## Variáveis de ambiente
| Variável | Padrão | Descrição |
|---|---|---|
| `PORT` | `8000` | Porta usada no Docker/health |
| `DATA_FILE` | `backend/data/qrcodes.json` | Arquivo JSON de persistência |
| `SSE_MAX_EVENTOS` | `30` | Máximo de eventos padrão no stream SSE |
| `CORS_ORIGINS` | `*` | Origens permitidas separadas por vírgula |

## Motor de QR
- Se a biblioteca `qrcode` estiver instalada (está em `requirements.txt`), os QR codes são reais (correção de erro H, suporta logo).
- Sem `qrcode`, a API usa um gerador pseudo-QR determinístico com Pillow (visual de QR, **não escaneável**). `GET /api/health` informa o motor ativo em `qr.biblioteca`.

## Rotas
| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/health` | Status, versão, porta, motor de QR |
| POST | `/api/qrcodes` | Cria QR code. Corpo: `{url, cor?, fundo?, logo?}`. `cor`/`fundo` em hex `#RRGGBB`; `logo` é data URL base64 (png/jpeg/webp até 150 KB) ou texto de 1–3 caracteres. Retorna `201` com o registro. |
| GET | `/api/qrcodes` | Lista QR codes: `{total, itens[]}` |
| GET | `/api/qrcodes/{id}` | Detalhe do QR code |
| GET | `/api/qrcodes/{id}/imagem?formato=png\|svg&modulo=10` | Imagem do QR code (`image/png` ou `image/svg+xml`). `modulo` entre 4 e 24. |
| GET | `/api/qrcodes/{id}/scans` | Lista de scans: `{qrcodeId, total, ultimoScanEm, scans[]}` |
| POST | `/api/redirect/{id}` | Conta um scan (IP e user-agent da requisição) e retorna `{qrcodeId, url, shortCode, totalScans, redirecionar: true, scan}` |
| GET | `/api/qrcodes/{id}/scans/stream?max_eventos=30&intervalo=0.5` | SSE (`text/event-stream`): envia `event: contagem` com `totalScans` a cada mudança e `event: fim` ao encerrar. `max_eventos` entre 0 e 100 (0 usa `SSE_MAX_EVENTOS`). |

### Formato de um QR code
```json
{
  "id": "a1b2c3d4e5",
  "url": "https://exemplo.com.br/promo",
  "cor": "#1A2B3C",
  "fundo": "#FFFFFF",
  "temLogo": true,
  "shortCode": "A1B2C3",
  "criadoEm": "2026-12-26T12:00:00.000Z",
  "totalScans": 0,
  "ultimoScanEm": null,
  "links": {
    "detalhe": "/api/qrcodes/a1b2c3d4e5",
    "imagem": "/api/qrcodes/a1b2c3d4e5/imagem",
    "scans": "/api/qrcodes/a1b2c3d4e5/scans",
    "stream": "/api/qrcodes/a1b2c3d4e5/scans/stream",
    "redirect": "/api/redirect/a1b2c3d4e5"
  }
}
```
Erros: `404 {"detail": "QR code não encontrado"}`; `422` para validação (Pydantic/FastAPI).

## Testes
```bash
pip install -r requirements-dev.txt
python -m pytest tests -q
```

## Docker
```bash
docker build -t qr-codes-backend .
docker run --rm -p 8000:8000 qr-codes-backend
```
