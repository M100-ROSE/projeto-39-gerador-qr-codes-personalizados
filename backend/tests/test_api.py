"""Testes de integração da API de QR codes personalizados."""
from __future__ import annotations

import base64
import io
import os
import tempfile
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from PIL import Image

TMP_DIR = Path(tempfile.gettempdir())
os.environ["DATA_FILE"] = str(TMP_DIR / "projeto39-qrcodes-teste.json")
if Path(os.environ["DATA_FILE"]).exists():
    Path(os.environ["DATA_FILE"]).unlink()
os.environ.setdefault("SSE_MAX_EVENTOS", "1")

from app.main import app  # noqa: E402

cliente = TestClient(app)


def _logo_png_data_url() -> str:
    buffer = io.BytesIO()
    Image.new("RGBA", (12, 12), (255, 0, 0, 255)).save(buffer, "PNG")
    return "data:image/png;base64," + base64.b64encode(buffer.getvalue()).decode()


LOGO_PNG_DATA_URL = _logo_png_data_url()


def _criar(**extra):
    corpo = {"url": "https://exemplo.com.br/promo", "cor": "#1A2B3C", **extra}
    return cliente.post("/api/qrcodes", json=corpo)


def test_health():
    r = cliente.get("/api/health")
    assert r.status_code == 200
    corpo = r.json()
    assert corpo["status"] == "ok"
    assert corpo["servico"] == "gerador-qr-codes-personalizados"
    assert "qr" in corpo


def test_criar_qrcode_e_listar():
    r = _criar()
    assert r.status_code == 201
    qr = r.json()
    assert len(qr["id"]) == 10
    assert qr["url"] == "https://exemplo.com.br/promo"
    assert qr["cor"] == "#1A2B3C"
    assert qr["fundo"] == "#FFFFFF"
    assert qr["temLogo"] is False
    assert qr["totalScans"] == 0

    lista = cliente.get("/api/qrcodes").json()
    assert lista["total"] >= 1
    assert any(item["id"] == qr["id"] for item in lista["itens"])

    detalhe = cliente.get(f"/api/qrcodes/{qr['id']}")
    assert detalhe.status_code == 200
    assert detalhe.json()["id"] == qr["id"]


def test_qrcode_inexistente_retorna_404():
    assert cliente.get("/api/qrcodes/naoexiste").status_code == 404
    assert cliente.get("/api/qrcodes/naoexiste/imagem").status_code == 404
    assert cliente.post("/api/redirect/naoexiste").status_code == 404


@pytest.mark.parametrize(
    "corpo",
    [
        {"url": "ftp://exemplo.com", "cor": "#000000"},
        {"url": "https://exemplo.com", "cor": "azul"},
        {"url": "https://exemplo.com", "cor": "#000000", "fundo": "#12"},
        {"url": "https://exemplo.com", "cor": "#000000", "logo": "texto-longo-demais"},
        {"url": "https://exemplo.com", "cor": "#000000", "logo": "data:image/png;base64,@@@@"},
        {"cor": "#000000"},
    ],
)
def test_validacao_de_entrada(corpo):
    assert cliente.post("/api/qrcodes", json=corpo).status_code == 422


def test_imagem_png_valida_com_espacamento_novo():
    qr = _criar(cor="#123456", fundo="#FAFAFA").json()
    r = cliente.get(f"/api/qrcodes/{qr['id']}/imagem", params={"modulo": 6})
    assert r.status_code == 200
    assert r.headers["content-type"].startswith("image/png")
    imagem = Image.open(io.BytesIO(r.content))
    imagem.verify()
    # matriz de 25 (+8 de borda) * 6px = 198px no fallback; com qrcode lib o tamanho é múltiplo de 6
    assert imagem.width == imagem.height
    assert imagem.width % 6 == 0
    assert imagem.width >= 25 * 6


def test_imagem_png_aceita_logo_texto_e_imagem():
    qr_texto = _criar(logo="AB").json()
    qr_img = _criar(logo=LOGO_PNG_DATA_URL).json()
    assert qr_texto["temLogo"] is True
    assert qr_img["temLogo"] is True
    for qr in (qr_texto, qr_img):
        r = cliente.get(f"/api/qrcodes/{qr['id']}/imagem")
        assert r.status_code == 200
        Image.open(io.BytesIO(r.content)).verify()


def test_imagem_svg():
    qr = _criar().json()
    r = cliente.get(f"/api/qrcodes/{qr['id']}/imagem", params={"formato": "svg"})
    assert r.status_code == 200
    assert r.headers["content-type"].startswith("image/svg+xml")
    assert r.text.startswith("<svg")
    assert r.text.rstrip().endswith("</svg>")


def test_redirect_conta_scans_e_lista_scans():
    qr = _criar().json()
    for _ in range(3):
        r = cliente.post(f"/api/redirect/{qr['id']}", headers={"user-agent": "pytest/1.0"})
        assert r.status_code == 200
        assert r.json()["url"] == "https://exemplo.com.br/promo"
    assert r.json()["totalScans"] == 3

    scans = cliente.get(f"/api/qrcodes/{qr['id']}/scans").json()
    assert scans["total"] == 3
    assert len(scans["scans"]) == 3
    assert scans["scans"][0]["userAgent"] == "pytest/1.0"
    assert cliente.get(f"/api/qrcodes/{qr['id']}").json()["totalScans"] == 3


def test_stream_sse_emite_contagem_e_fim():
    qr = _criar().json()
    cliente.post(f"/api/redirect/{qr['id']}")
    with cliente.stream(
        "GET", f"/api/qrcodes/{qr['id']}/scans/stream", params={"max_eventos": 1, "intervalo": 0.05}
    ) as resposta:
        assert resposta.status_code == 200
        assert resposta.headers["content-type"].startswith("text/event-stream")
        texto = "".join(resposta.iter_text())
    assert "event: contagem" in texto
    assert '"totalScans": 1' in texto
    assert "event: fim" in texto
