# Projeto 39 — Gerador de QR Codes Personalizados

Aplicação web para criar QR codes personalizados com cores próprias, fundo configurável e logo central (imagem ou monograma), acompanhar os scans de cada código (total, último scan e linha do tempo) e testar o redirecionamento. A imagem do QR é gerada no backend com Pillow (e com a biblioteca `qrcode` como motor real quando instalada) e exibida em PNG ou SVG.

## Stack

| Camada | Tecnologias |
|---|---|
| Front-end | React 18 + Vite 5 (JavaScript/JSX), CSS próprio, servido por Nginx no Docker |
| Back-end | Python 3.11+ com FastAPI + Uvicorn, Pydantic, Pillow e `qrcode` (porta **8000**) |
| Persistência | Arquivo JSON local (`backend/data/qrcodes.json`) |

## Estrutura de pastas

```
projeto-39-gerador-qr-codes-personalizados/
├── README.md
├── .gitignore
├── docker-compose.yml
├── backend/
│   ├── app/                 # main.py (rotas), models.py, qr.py, storage.py
│   ├── data/                # .gitkeep (JSON de persistência fica fora do Git)
│   ├── tests/               # test_api.py (pytest)
│   ├── Dockerfile
│   ├── requirements.txt / requirements-dev.txt
│   └── README.md
└── frontend/
    ├── src/                 # App.jsx, api.js, mock.js, format.js, Icons.jsx, styles.css
    │   └── components/      # QrForm.jsx, QrPreview.jsx, QrList.jsx, ScansPanel.jsx
    ├── Dockerfile / nginx.conf / .dockerignore
    ├── .env.example
    ├── index.html / vite.config.js / package.json
    └── README.md
```

## Como rodar localmente

### Back-end (porta 8000)

```powershell
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Documentação interativa (Swagger): `http://localhost:8000/docs`. Health check: `GET http://localhost:8000/api/health`.

### Front-end (porta 5173 no dev)

```powershell
cd frontend
npm install
npm run dev
```

Acesse `http://localhost:5173`. O front lê `VITE_API_URL` (padrão `http://localhost:8000`); crie `frontend/.env.local` a partir de `.env.example` se quiser apontar para outra URL. Sem o backend no ar, a interface entra em modo demonstração (dados simulados em `localStorage`).

Build de produção: `npm run build` e `npm run preview`.

## Docker Compose

```powershell
docker compose up --build
```

| Serviço | Porta no host | Descrição |
|---|---|---|
| `backend` | `8000` | FastAPI/Uvicorn; `PORT=8000` |
| `frontend` | `8080` | Build Vite com `VITE_API_URL=http://localhost:8000` e Nginx na porta 80 do container |

Front em `http://localhost:8080`, API em `http://localhost:8000`.

## Variáveis de ambiente principais

| Serviço | Variável | Padrão | Descrição |
|---|---|---|---|
| backend | `PORT` | `8000` | Porta HTTP (usada no Docker) |
| backend | `DATA_FILE` | `backend/data/qrcodes.json` | Arquivo JSON de persistência |
| backend | `SSE_MAX_EVENTOS` | `30` | Máximo de eventos no stream SSE |
| backend | `CORS_ORIGINS` | `*` | Origens permitidas, separadas por vírgula |
| frontend | `VITE_API_URL` | `http://localhost:8000` | URL base da API (embutida no build) |

> `VITE_API_URL` é resolvida pelo **navegador**; em Docker, `localhost` é a máquina host, então mantenha `http://localhost:8000`.

## O que foi testado

- **Back-end:** testes executados com sucesso — `python -m pytest tests -q`: **14 passando**. A biblioteca opcional `qrcode` não estava instalada no ambiente, então os testes exercitaram o motor pseudo-QR com Pillow; o caminho com `qrcode` real não foi validado aqui.
- **Front-end:** não foi buildado nem executado em navegador (`npm install`, `npm run build`, `npm run dev` não rodaram); apenas revisão estática de imports, exports e sintaxe JSX, conforme o README interno do frontend.
- **Docker:** as imagens e o `docker compose up --build` deste repositório **não foram executados**.
- **Integrações opcionais / caminhos reais não exercitados:** leitura de QR real com câmera e o motor `qrcode` real não foram validados ponta a ponta neste ambiente; o modo demonstração do front (quando a API não responde) também não foi testado ao vivo.

## READMEs internos

- [Backend — API FastAPI](backend/README.md)
- [Frontend — QR Studio (React + Vite)](frontend/README.md)
