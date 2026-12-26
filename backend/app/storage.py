"""Persistência simples em arquivo JSON (com lock de thread e escrita atômica)."""
from __future__ import annotations

import json
import os
import threading
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

DIRETORIO_DADOS = Path(__file__).resolve().parent.parent / "data"


def agora_iso() -> str:
    """Data/hora atual em UTC no formato ISO-8601 com sufixo Z."""
    return datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def caminho_dados_padrao() -> Path:
    return Path(os.environ.get("DATA_FILE") or (DIRETORIO_DADOS / "qrcodes.json"))


class ArmazenamentoQR:
    """Guarda QR codes e seus scans em memória, sincronizado em JSON."""

    def __init__(self, caminho: str | Path | None = None) -> None:
        self.caminho = Path(caminho) if caminho else caminho_dados_padrao()
        self._lock = threading.RLock()
        self._qrcodes: dict[str, dict[str, Any]] = {}
        self._carregar()

    # ------------------------------------------------------------------ io
    def _carregar(self) -> None:
        with self._lock:
            if not self.caminho.exists():
                return
            try:
                bruto = json.loads(self.caminho.read_text(encoding="utf-8"))
            except (OSError, json.JSONDecodeError):
                # arquivo corrompido: não derruba a API, começa vazio
                return
            itens = bruto.get("qrcodes", {}) if isinstance(bruto, dict) else {}
            if isinstance(itens, dict):
                self._qrcodes = itens

    def _persistir(self) -> None:
        self.caminho.parent.mkdir(parents=True, exist_ok=True)
        temporario = self.caminho.with_suffix(self.caminho.suffix + ".tmp")
        temporario.write_text(
            json.dumps({"qrcodes": self._qrcodes}, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )
        os.replace(temporario, self.caminho)

    # ------------------------------------------------------------- consultas
    def listar(self) -> list[dict[str, Any]]:
        with self._lock:
            return sorted(
                (dict(item) for item in self._qrcodes.values()),
                key=lambda q: q.get("criadoEm", ""),
                reverse=True,
            )

    def obter(self, qr_id: str) -> dict[str, Any] | None:
        with self._lock:
            item = self._qrcodes.get(qr_id)
            return dict(item) if item else None

    # ------------------------------------------------------------- mutações
    def salvar(self, qr: dict[str, Any]) -> dict[str, Any]:
        with self._lock:
            self._qrcodes[qr["id"]] = qr
            self._persistir()
            return dict(qr)

    def registrar_scan(self, qr_id: str, scan: dict[str, Any]) -> tuple[dict[str, Any], int] | None:
        with self._lock:
            qr = self._qrcodes.get(qr_id)
            if qr is None:
                return None
            scans = qr.setdefault("scans", [])
            # limita o histórico em disco para evitar crescimento infinito
            scans.append(scan)
            if len(scans) > 5000:
                del scans[: len(scans) - 5000]
            qr["totalScans"] = int(qr.get("totalScans", 0)) + 1
            qr["ultimoScanEm"] = scan["quando"]
            self._persistir()
            return dict(qr), qr["totalScans"]
