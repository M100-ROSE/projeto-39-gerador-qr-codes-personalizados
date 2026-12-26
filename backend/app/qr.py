"""Geração de QR codes (PNG/SVG) com cores personalizadas e logo central.

Usa a biblioteca `qrcode` quando disponível. Caso contrário, gera uma matriz
pseudo-QR determinística a partir da URL (visual de QR, sem codificação real),
o que mantém a API funcional em ambientes sem a dependência.
"""
from __future__ import annotations

import base64
import hashlib
import io
from typing import Any

from PIL import Image, ImageDraw, ImageFont

try:  # pragma: no cover - depende do ambiente
    import qrcode as _qrcode
    from qrcode.constants import ERROR_CORRECT_H as _ERROR_CORRECT_H
except Exception:  # pragma: no cover - fallback
    _qrcode = None
    _ERROR_CORRECT_H = None

TAMANHO_MATRIZ_FALLBACK = 25
BORDA_PADRAO = 4
MODULO_PADRAO = 10


class LogoInvalidoError(ValueError):
    """Logo informado não pôde ser processado."""


# ---------------------------------------------------------------- matriz
def gerar_matriz(url: str, borda: int = BORDA_PADRAO) -> list[list[bool]]:
    """Retorna a matriz de módulos (True = escuro). Inclui a borda de silêncio."""
    if _qrcode is not None:
        qr = _qrcode.QRCode(error_correction=_ERROR_CORRECT_H, border=borda, box_size=1)
        qr.add_data(url)
        qr.make(fit=True)
        return [list(linha) for linha in qr.get_matrix()]
    return _matriz_fallback(url, borda)


def _matriz_fallback(url: str, borda: int) -> list[list[bool]]:
    n = TAMANHO_MATRIZ_FALLBACK
    matriz = [[False] * n for _ in range(n)]

    def reservado(r: int, c: int) -> bool:
        return (
            (r < 8 and c < 8)
            or (r < 8 and c >= n - 8)
            or (r >= n - 8 and c < 8)
            or r == 6
            or c == 6
        )

    def desenhar_marcador(r0: int, c0: int) -> None:
        for dr in range(7):
            for dc in range(7):
                na_borda = dr in (0, 6) or dc in (0, 6)
                no_centro = 2 <= dr <= 4 and 2 <= dc <= 4
                matriz[r0 + dr][c0 + dc] = na_borda or no_centro

    desenhar_marcador(0, 0)
    desenhar_marcador(0, n - 7)
    desenhar_marcador(n - 7, 0)

    for i in range(8, n - 8):
        matriz[6][i] = i % 2 == 0
        matriz[i][6] = i % 2 == 0

    fluxo = hashlib.sha256(("qr:" + url).encode("utf-8")).digest()
    indice = 0
    for r in range(n):
        for c in range(n):
            if reservado(r, c):
                continue
            if indice > 0 and indice % 8 == 0:
                fluxo = hashlib.sha256(fluxo + b"|" + url.encode("utf-8")).digest()
            byte = fluxo[(indice // 8) % len(fluxo)]
            matriz[r][c] = bool((byte >> (indice % 8)) & 1)
            indice += 1

    if borda <= 0:
        return matriz
    largura = n + 2 * borda
    saida = [[False] * largura for _ in range(largura)]
    for r in range(n):
        for c in range(n):
            saida[r + borda][c + borda] = matriz[r][c]
    return saida


# ------------------------------------------------------------------ cores
def _hex_para_rgb(valor: str) -> tuple[int, int, int]:
    texto = valor.lstrip("#")
    return int(texto[0:2], 16), int(texto[2:4], 16), int(texto[4:6], 16)


# ------------------------------------------------------------------- logo
def _carregar_logo(logo: str) -> Image.Image | None:
    """Retorna imagem RGBA do logo ou None quando o logo é texto."""
    if not logo.lower().startswith("data:"):
        return None
    try:
        conteudo = logo.split(",", 1)[1]
        bruto = base64.b64decode(conteudo, validate=True)
        imagem = Image.open(io.BytesIO(bruto))
        imagem.load()
        return imagem.convert("RGBA")
    except Exception as exc:
        raise LogoInvalidoError("não foi possível ler a imagem do logo") from exc


def _aplicar_logo(
    imagem: Image.Image,
    logo: str,
    cor: tuple[int, int, int],
    fundo: tuple[int, int, int],
) -> None:
    largura, altura = imagem.size
    lado = max(24, int(min(largura, altura) * 0.24))
    margem = max(3, lado // 10)
    cx, cy = largura // 2, altura // 2
    desenho = ImageDraw.Draw(imagem)

    # área de respiro atrás do logo (mantém contraste e leitura)
    desenho.rounded_rectangle(
        (cx - lado // 2 - margem, cy - lado // 2 - margem, cx + lado // 2 + margem, cy + lado // 2 + margem),
        radius=max(4, lado // 8),
        fill=fundo,
    )

    imagem_logo = _carregar_logo(logo)
    if imagem_logo is not None:
        imagem_logo.thumbnail((lado - 2 * margem, lado - 2 * margem), Image.LANCZOS)
        x = cx - imagem_logo.width // 2
        y = cy - imagem_logo.height // 2
        imagem.paste(imagem_logo, (x, y), imagem_logo)
        return

    texto = logo[:3]
    tamanho_fonte = max(12, int((lado - 2 * margem) * 0.8))
    try:
        fonte = ImageFont.load_default(size=tamanho_fonte)
    except TypeError:  # Pillow antigo
        fonte = ImageFont.load_default()
    desenho.text((cx, cy), texto, fill=cor, font=fonte, anchor="mm")


# -------------------------------------------------------------------- PNG
def gerar_png(
    url: str,
    cor: str = "#000000",
    fundo: str = "#FFFFFF",
    logo: str | None = None,
    modulo: int = MODULO_PADRAO,
    borda: int = BORDA_PADRAO,
) -> bytes:
    """Gera o QR code em PNG (bytes)."""
    modulo = max(4, min(int(modulo), 24))
    matriz = gerar_matriz(url, borda=borda)
    n = len(matriz)
    rgb_cor = _hex_para_rgb(cor)
    rgb_fundo = _hex_para_rgb(fundo)

    tamanho = n * modulo
    imagem = Image.new("RGB", (tamanho, tamanho), rgb_fundo)
    desenho = ImageDraw.Draw(imagem)
    for r, linha in enumerate(matriz):
        for c, escuro in enumerate(linha):
            if escuro:
                x0, y0 = c * modulo, r * modulo
                desenho.rectangle((x0, y0, x0 + modulo - 1, y0 + modulo - 1), fill=rgb_cor)

    if logo:
        _aplicar_logo(imagem, logo, rgb_cor, rgb_fundo)

    saida = io.BytesIO()
    imagem.save(saida, format="PNG", optimize=True)
    return saida.getvalue()


# -------------------------------------------------------------------- SVG
def gerar_svg(
    url: str,
    cor: str = "#000000",
    fundo: str = "#FFFFFF",
    logo: str | None = None,
    borda: int = BORDA_PADRAO,
) -> str:
    """Gera o QR code em SVG vetorial simples (1 unidade por módulo)."""
    matriz = gerar_matriz(url, borda=borda)
    n = len(matriz)
    partes = [
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {n} {n}" '
        f'shape-rendering="crispEdges" role="img" aria-label="QR code">',
        f'<rect width="{n}" height="{n}" fill="{fundo}"/>',
        f'<path fill="{cor}" d="',
    ]
    caminho: list[str] = []
    for r, linha in enumerate(matriz):
        c = 0
        while c < n:
            if linha[c]:
                inicio = c
                while c < n and linha[c]:
                    c += 1
                caminho.append(f"M{inicio} {r}h{c - inicio}v1h-{c - inicio}z")
            else:
                c += 1
    partes.append("".join(caminho))
    partes.append('"/>')
    if logo:
        if logo.lower().startswith("data:"):
            lado = n * 0.24
            partes.append(
                f'<image href="{logo}" x="{(n - lado) / 2:.2f}" y="{(n - lado) / 2:.2f}" '
                f'width="{lado:.2f}" height="{lado:.2f}" preserveAspectRatio="xMidYMid meet"/>'
            )
        else:
            texto = (
                logo[:3]
                .replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
            )
            partes.append(
                f'<rect x="{n * 0.36:.2f}" y="{n * 0.36:.2f}" width="{n * 0.28:.2f}" '
                f'height="{n * 0.28:.2f}" fill="{fundo}"/>'
                f'<text x="{n / 2:.2f}" y="{n / 2:.2f}" font-family="sans-serif" '
                f'font-size="{n * 0.16:.2f}" font-weight="bold" fill="{cor}" '
                f'text-anchor="middle" dominant-baseline="central">{texto}</text>'
            )
    partes.append("</svg>")
    return "".join(partes)


def info_renderizacao() -> dict[str, Any]:
    """Informa qual mecanismo de QR está ativo (útil em /api/health)."""
    return {
        "biblioteca": "qrcode" if _qrcode is not None else "fallback-pseudo-qr",
        "correcaoErro": "H" if _qrcode is not None else None,
        "png": "pillow",
    }
