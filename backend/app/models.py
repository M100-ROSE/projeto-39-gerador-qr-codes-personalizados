"""Schemas de entrada/saída da API de QR codes personalizados."""
from __future__ import annotations

import base64
import binascii
from urllib.parse import urlparse

from pydantic import BaseModel, Field, field_validator

COR_PADRAO = "#000000"
FUNDO_PADRAO = "#FFFFFF"
_DATA_URL_PREFIXOS = (
    "data:image/png;base64,",
    "data:image/jpeg;base64,",
    "data:image/jpg;base64,",
    "data:image/webp;base64,",
)


def normalizar_hex(valor: str) -> str:
    """Valida e normaliza uma cor hexadecimal no formato #RRGGBB."""
    texto = (valor or "").strip().upper()
    if len(texto) == 4 and texto.startswith("#"):
        texto = "#" + "".join(c * 2 for c in texto[1:])
    if len(texto) != 7 or not texto.startswith("#"):
        raise ValueError("cor deve estar no formato hexadecimal #RRGGBB")
    try:
        int(texto[1:], 16)
    except ValueError as exc:  # pragma: no cover - defensivo
        raise ValueError("cor deve estar no formato hexadecimal #RRGGBB") from exc
    return texto


def validar_logo(valor: str | None) -> str | None:
    """Logo aceita: data URL base64 de imagem (png/jpeg/webp) ou texto curto (1-3 caracteres)."""
    if valor is None:
        return None
    texto = valor.strip()
    if not texto:
        return None
    if texto.lower().startswith("data:"):
        minusculo = texto.lower()
        prefixo = next((p for p in _DATA_URL_PREFIXOS if minusculo.startswith(p)), None)
        if prefixo is None:
            raise ValueError("logo data URL deve ser image/png, image/jpeg ou image/webp em base64")
        conteudo = texto[len(prefixo):].strip()
        try:
            bruto = base64.b64decode(conteudo, validate=True)
        except (binascii.Error, ValueError) as exc:
            raise ValueError("logo data URL com base64 inválido") from exc
        if not bruto or len(bruto) > 150_000:
            raise ValueError("logo deve ter entre 1 byte e 150 KB")
        return "data:" + prefixo[len("data:"):] + conteudo
    if len(texto) > 3:
        raise ValueError("logo deve ser uma data URL de imagem ou um texto de até 3 caracteres")
    return texto


class QrCodeEntrada(BaseModel):
    url: str = Field(min_length=8, max_length=2048, description="URL de destino (http/https)")
    cor: str = Field(default=COR_PADRAO, description="Cor dos módulos em hexadecimal")
    fundo: str = Field(default=FUNDO_PADRAO, description="Cor de fundo em hexadecimal")
    logo: str | None = Field(
        default=None,
        description="Opcional: data URL base64 (png/jpeg/webp) ou texto de até 3 caracteres",
    )

    @field_validator("url")
    @classmethod
    def validar_url(cls, valor: str) -> str:
        texto = valor.strip()
        partes = urlparse(texto)
        if partes.scheme not in ("http", "https") or not partes.netloc or "." not in partes.netloc:
            raise ValueError("url deve ser uma URL http/https válida")
        return texto

    @field_validator("cor")
    @classmethod
    def validar_cor(cls, valor: str) -> str:
        return normalizar_hex(valor)

    @field_validator("fundo")
    @classmethod
    def validar_fundo(cls, valor: str) -> str:
        return normalizar_hex(valor)

    @field_validator("logo")
    @classmethod
    def validar_logo_campo(cls, valor: str | None) -> str | None:
        return validar_logo(valor)
