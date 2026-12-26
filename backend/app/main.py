"""API de geração de QR codes personalizados com tracking de scans em tempo real."""
from __future__ import annotations

import asyncio
import json
import os
import uuid
from typing import Any, AsyncIterator

from fastapi import FastAPI, HTTPException, Query, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse

from . import qr as qr_mod
from .models import QrCodeEntrada
from .storage import ArmazenamentoQR, agora_iso

VERSAO = "1.0.0"
SERVICO = "gerador-qr-codes-personalizados"
PORTA = int(os.environ.get("PORT", "8000"))
SSE_MAX_EVENTOS = int(os.environ.get("SSE_MAX_EVENTOS", "30"))

app = FastAPI(
    title="Gerador de QR Codes Personalizados",
    version=VERSAO,
    description="Cria QR codes com cores e logo, e acompanha scans em tempo real (SSE/polling).",
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

store = ArmazenamentoQR()


# ------------------------------------------------------------------ helpers
def _url_publica(qr_id: str) -> str:
    return f"/api/qrcodes/{qr_id}"


def _serializar(qr: dict[str, Any], incluir_scans: bool = False) -> dict[str, Any]:
    qr_id = qr["id"]
    dados: dict[str, Any] = {
        "id": qr_id,
        "url": qr["url"],
        "cor": qr["cor"],
        "fundo": qr["fundo"],
        "temLogo": bool(qr.get("logo")),
        "shortCode": qr["shortCode"],
        "criadoEm": qr["criadoEm"],
        "totalScans": int(qr.get("totalScans", 0)),
        "ultimoScanEm": qr.get("ultimoScanEm"),
        "links": {
            "detalhe": _url_publica(qr_id),
            "imagem": f"{_url_publica(qr_id)}/imagem",
            "scans": f"{_url_publica(qr_id)}/scans",
            "stream": f"{_url_publica(qr_id)}/scans/stream",
            "redirect": f"/api/redirect/{qr_id}",
        },
    }
    if incluir_scans:
        dados["scans"] = list(qr.get("scans", []))
    return dados


def _obter_ou_404(qr_id: str) -> dict[str, Any]:
    qr = store.obter(qr_id)
    if qr is None:
        raise HTTPException(status_code=404, detail="QR code não encontrado")
    return qr


# -------------------------------------------------------------------- rotas
@app.get("/", tags=["meta"])
def raiz() -> dict[str, Any]:
    return {
        "servico": SERVICO,
        "versao": VERSAO,
        "rotas": [
            "GET /api/health",
            "POST /api/qrcodes",
            "GET /api/qrcodes",
            "GET /api/qrcodes/{id}",
            "GET /api/qrcodes/{id}/imagem",
            "GET /api/qrcodes/{id}/scans",
            "GET /api/qrcodes/{id}/scans/stream",
            "POST /api/redirect/{id}",
        ],
    }


@app.get("/api/health", tags=["meta"])
def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "servico": SERVICO,
        "versao": VERSAO,
        "porta": PORTA,
        "totalQrCodes": len(store.listar()),
        "qr": qr_mod.info_renderizacao(),
        "armazenamento": {"tipo": "json", "arquivo": store.caminho.name},
    }


@app.post("/api/qrcodes", status_code=201, tags=["qrcodes"])
def criar_qrcode(entrada: QrCodeEntrada) -> dict[str, Any]:
    qr_id = uuid.uuid4().hex[:10]
    while store.obter(qr_id) is not None:
        qr_id = uuid.uuid4().hex[:10]
    registro = {
        "id": qr_id,
        "url": entrada.url,
        "cor": entrada.cor,
        "fundo": entrada.fundo,
        "logo": entrada.logo,
        "shortCode": qr_id[:6].upper(),
        "criadoEm": agora_iso(),
        "totalScans": 0,
        "ultimoScanEm": None,
        "scans": [],
    }
    store.salvar(registro)
    return _serializar(registro)


@app.get("/api/qrcodes", tags=["qrcodes"])
def listar_qrcodes() -> dict[str, Any]:
    itens = [_serializar(qr) for qr in store.listar()]
    return {"total": len(itens), "itens": itens}


@app.get("/api/qrcodes/{qr_id}", tags=["qrcodes"])
def detalhar_qrcode(qr_id: str) -> dict[str, Any]:
    return _serializar(_obter_ou_404(qr_id))


@app.get(
    "/api/qrcodes/{qr_id}/imagem",
    tags=["qrcodes"],
    response_class=Response,
    responses={200: {"content": {"image/png": {}, "image/svg+xml": {}}}},
)
def imagem_qrcode(
    qr_id: str,
    formato: str = Query(default="png", pattern="^(png|svg)$"),
    modulo: int = Query(default=10, ge=4, le=24),
) -> Response:
    qr = _obter_ou_404(qr_id)
    if formato == "svg":
        conteudo = qr_mod.gerar_svg(qr["url"], qr["cor"], qr["fundo"], qr.get("logo"))
        return Response(
            content=conteudo,
            media_type="image/svg+xml; charset=utf-8",
            headers={
                "Content-Disposition": f'inline; filename="qrcode-{qr_id}.svg"',
                "Cache-Control": "no-store",
            },
        )
    try:
        conteudo_png = qr_mod.gerar_png(
            qr["url"], qr["cor"], qr["fundo"], qr.get("logo"), modulo=modulo
        )
    except qr_mod.LogoInvalidoError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    return Response(
        content=conteudo_png,
        media_type="image/png",
        headers={
            "Content-Disposition": f'inline; filename="qrcode-{qr_id}.png"',
            "Cache-Control": "no-store",
        },
    )


@app.get("/api/qrcodes/{qr_id}/scans", tags=["scans"])
def listar_scans(qr_id: str) -> dict[str, Any]:
    qr = _obter_ou_404(qr_id)
    scans = list(qr.get("scans", []))
    return {
        "qrcodeId": qr_id,
        "total": int(qr.get("totalScans", 0)),
        "ultimoScanEm": qr.get("ultimoScanEm"),
        "scans": scans,
    }


@app.post("/api/redirect/{qr_id}", tags=["scans"])
def registrar_scan(qr_id: str, request: Request) -> dict[str, Any]:
    """Conta o scan e devolve a URL de destino do QR code."""
    encaminhado = request.headers.get("x-forwarded-for", "")
    origem = encaminhado.split(",")[0].strip() if encaminhado else (
        request.client.host if request.client else "desconhecida"
    )
    scan = {
        "id": uuid.uuid4().hex[:8],
        "quando": agora_iso(),
        "origem": origem[:64],
        "userAgent": (request.headers.get("user-agent") or "")[:200],
    }
    resultado = store.registrar_scan(qr_id, scan)
    if resultado is None:
        raise HTTPException(status_code=404, detail="QR code não encontrado")
    qr, total = resultado
    return {
        "qrcodeId": qr_id,
        "url": qr["url"],
        "shortCode": qr["shortCode"],
        "totalScans": total,
        "redirecionar": True,
        "scan": scan,
    }


def _evento_sse(evento: str, dados: dict[str, Any]) -> str:
    return f"event: {evento}\ndata: {json.dumps(dados, ensure_ascii=False)}\n\n"


@app.get("/api/qrcodes/{qr_id}/scans/stream", tags=["scans"])
async def stream_scans(
    qr_id: str,
    request: Request,
    max_eventos: int = Query(default=0, ge=0, le=100),
    intervalo: float = Query(default=0.0, ge=0.0, le=10.0),
) -> StreamingResponse:
    """SSE: envia a contagem de scans imediatamente e a cada atualização."""
    _obter_ou_404(qr_id)
    limite = max_eventos or max(1, min(SSE_MAX_EVENTOS, 100))
    espera = intervalo if intervalo > 0 else 0.5

    async def gerador() -> AsyncIterator[str]:
        enviados = 0
        ultimo_total = -1
        while enviados < limite:
            if await request.is_disconnected():
                break
            qr = store.obter(qr_id)
            if qr is None:
                yield _evento_sse("encerrado", {"qrcodeId": qr_id, "motivo": "removido"})
                break
            total = int(qr.get("totalScans", 0))
            # primeiro evento sempre; depois só quando a contagem mudar
            if total != ultimo_total:
                ultimo_total = total
                yield _evento_sse(
                    "contagem",
                    {
                        "qrcodeId": qr_id,
                        "totalScans": total,
                        "ultimoScanEm": qr.get("ultimoScanEm"),
                        "emitidoEm": agora_iso(),
                    },
                )
                enviados += 1
            if enviados >= limite:
                break
            await asyncio.sleep(espera)
            if enviados == 1 and store.obter(qr_id) and int(store.obter(qr_id).get("totalScans", 0)) == ultimo_total:
                # mantém a conexão viva com um comentário SSE
                yield ": heartbeat\n\n"
        yield _evento_sse("fim", {"qrcodeId": qr_id, "eventos": enviados})

    return StreamingResponse(
        gerador(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )
