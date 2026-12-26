# QR Studio — Frontend

Interface em **React + Vite** para o gerador de QR codes personalizados. Permite criar QR codes com cor, fundo e logo (imagem ou monograma), visualizar a prévia gerada pela API, acompanhar scans em tempo real e testar o redirecionamento.

## Requisitos

- Node.js 18+ (recomendado 20+)
- Backend rodando em `http://localhost:8000` (opcional: sem ele o app entra em modo demonstração)

## Como rodar

```bash
cd frontend
npm install
npm run dev
```

Acesse `http://localhost:5173`.

Variável de ambiente (opcional):

```bash
# .env.local
VITE_API_URL=http://localhost:8000
```

O padrão é `http://localhost:8000`. O valor é lido em tempo de build (`import.meta.env.VITE_API_URL`).

Build de produção:

```bash
npm run build
npm run preview
```

## Docker

```bash
docker build --build-arg VITE_API_URL=http://localhost:8000 -t qr-studio-frontend .
docker run --rm -p 8080:80 qr-studio-frontend
```

Acesse `http://localhost:8080`. O container usa Nginx com fallback de SPA.

> Em Docker, `http://localhost:8000` é resolvido pelo navegador do usuário (não pelo container), então funciona quando o backend está publicado na máquina host. A API precisa permitir CORS para a origem do frontend (o backend usa `CORS_ORIGINS=*` por padrão).

## Funcionalidades

- **Formulário de criação**: URL de destino validada, cor dos módulos (paleta + seletor personalizado), fundo (branco/marfim), aviso de contraste baixo e logo opcional por upload (PNG/JPG/WEBP até 150 KB) ou monograma de até 3 caracteres.
- **Prévia**: imagem real obtida de `GET /api/qrcodes/:id/imagem?formato=png&modulo=10`; no modo demonstração é exibida uma prévia ilustrativa em SVG (não escaneável).
- **Lista de QR codes**: `GET /api/qrcodes`, com seleção, contagem de scans, data de criação e último scan.
- **Scans em tempo real**: polling de `GET /api/qrcodes/:id/scans` a cada 5 s enquanto o painel está aberto, com total, último scan e linha do tempo (dispositivo inferido pelo user-agent, origem e horário).
- **Teste de redirecionamento**: `POST /api/redirect/:id`, atualiza o contador local e insere o novo scan no topo da linha do tempo.
- **Download e cópia**: baixa a imagem exibida (PNG real ou SVG ilustrativo) e copia a URL de destino.
- **Estados**: carregando (skeletons/spinners), vazio, erro e avisos em `aria-live`; layout responsivo e navegação por teclado com foco visível.

## Integração com a API

Contrato assumido (compatível com o backend FastAPI do projeto):

| Ação | Requisição | Resposta usada |
|---|---|---|
| Listar | `GET /api/qrcodes` | `{ total, itens: [{ id, url, cor, fundo, temLogo, shortCode, criadoEm, totalScans, ultimoScanEm, links }] }` |
| Criar | `POST /api/qrcodes` com `{ url, cor, fundo, logo }` | registro criado (`201`). `logo` é data URL base64 ou texto de até 3 caracteres; `null` quando ausente |
| Imagem | `GET /api/qrcodes/:id/imagem?formato=png&modulo=10` | blob de imagem |
| Scans | `GET /api/qrcodes/:id/scans` | `{ qrcodeId, total, ultimoScanEm, scans: [{ id, quando, origem, userAgent }] }` |
| Testar redirect | `POST /api/redirect/:id` | `{ qrcodeId, url, shortCode, totalScans, redirecionar, scan }` |

Erros de validação da API (`422` com `detail` em lista ou texto) são exibidos no formulário. Erros de rede/timeout (ou `5xx`) durante leitura entram em **modo demonstração**.

## Modo demonstração (fallback)

Quando a API não responde:

- A lista e os scans vêm de dados mock persistidos em `localStorage` (`qr-studio:mock:v1`), com 4 QR codes de exemplo.
- A prévia é um SVG ilustrativo gerado localmente (não escaneável) com as cores e o logo escolhidos.
- Criar e testar redirecionamento funcionam localmente: o QR criado é adicionado à lista local e o teste incrementa os scans.
- O cabeçalho e os painéis indicam claramente “Modo demonstração” e exibem um aviso com a URL da API que não respondeu.
- Ao atualizar a lista, o app tenta reconectar à API; se ela voltar, os dados reais substituem os locais.

O SSE (`/api/qrcodes/:id/scans/stream`) não é usado nesta versão; o painel utiliza polling de 5 s, conforme previsto no contrato.

## Estrutura

```
frontend/
├─ src/
│  ├─ App.jsx                 # estado global, fallback, polling e ações
│  ├─ api.js                  # cliente HTTP (timeout, erros normalizados)
│  ├─ mock.js                 # dados de demonstração + QR SVG ilustrativo
│  ├─ format.js               # normalizadores, datas e contraste
│  ├─ Icons.jsx               # ícones SVG inline e spinner
│  ├─ styles.css              # tema escuro, layout responsivo e acessibilidade
│  └─ components/
│     ├─ QrForm.jsx
│     ├─ QrPreview.jsx
│     ├─ QrList.jsx
│     └─ ScansPanel.jsx
├─ Dockerfile / nginx.conf
├─ .env.example
└─ package.json
```

## Verificações realizadas

- `package.json` validado como JSON; imports relativos e nomes de export/import conferidos.
- Revisão manual de sintaxe JSX, dependências de efeitos, estados de carregamento/erro/vazio e responsividade por breakpoints.
- **Não executado**: `npm install`, `npm run build`, `npm run dev` e testes em navegador (conforme instrução da tarefa).
