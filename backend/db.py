"""Persistence layer supporting Google Cloud Firestore with local SQLite fallback."""

from __future__ import annotations

import asyncio
import json
import logging
import os
import sqlite3
from pathlib import Path
from typing import Optional

from models import ReportSummary, SwarmReport

logger = logging.getLogger(__name__)

DEFAULT_DB_PATH = Path(__file__).resolve().parent / "data" / "reports.db"


class ReportStore:
    """Unified report persistence interface (Firestore in Cloud Run, SQLite locally)."""

    def __init__(self) -> None:
        self._firestore_client = None
        self._collection_name = os.getenv("FIRESTORE_COLLECTION", "swarm_reports")
        self._sqlite_path = Path(os.getenv("SQLITE_PATH", str(DEFAULT_DB_PATH)))
        self._use_firestore = False
        self._init_backend()

    def _init_backend(self) -> None:
        want_firestore = os.getenv("USE_FIRESTORE", "auto").lower()
        if want_firestore in ("true", "1", "yes") or (
            want_firestore == "auto" and os.getenv("GOOGLE_CLOUD_PROJECT")
        ):
            try:
                from google.cloud import firestore  # type: ignore

                self._firestore_client = firestore.AsyncClient()
                self._use_firestore = True
                logger.info("Persistence initialized with Google Cloud Firestore (%s).", self._collection_name)
                return
            except Exception as exc:
                logger.warning("Firestore unavailable (%s); falling back to local SQLite.", exc)

        self._sqlite_path.parent.mkdir(parents=True, exist_ok=True)
        with sqlite3.connect(self._sqlite_path) as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS reports (
                    report_id TEXT PRIMARY KEY,
                    created_at TEXT NOT NULL,
                    target_url TEXT NOT NULL,
                    audience_preset TEXT NOT NULL,
                    capture_mode TEXT NOT NULL,
                    simulation_mode TEXT NOT NULL,
                    conversion_rate REAL NOT NULL,
                    load_time_ms INTEGER NOT NULL,
                    page_title TEXT NOT NULL,
                    payload_json TEXT NOT NULL
                )
                """
            )
            conn.execute(
                "CREATE INDEX IF NOT EXISTS idx_reports_created_at ON reports (created_at DESC)"
            )
            conn.commit()
        logger.info("Persistence initialized with local SQLite at %s.", self._sqlite_path)

    async def save_report(self, report: SwarmReport) -> None:
        """Persist a full SwarmReport."""
        data = report.model_dump()
        if self._use_firestore and self._firestore_client is not None:
            doc_ref = self._firestore_client.collection(self._collection_name).document(report.report_id)
            await doc_ref.set(data)
            return

        payload_json = json.dumps(data)

        def _write() -> None:
            with sqlite3.connect(self._sqlite_path) as conn:
                conn.execute(
                    """
                    INSERT OR REPLACE INTO reports (
                        report_id, created_at, target_url, audience_preset,
                        capture_mode, simulation_mode, conversion_rate,
                        load_time_ms, page_title, payload_json
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        report.report_id,
                        report.created_at,
                        report.target_url,
                        report.audience_preset,
                        report.capture_mode,
                        report.simulation_mode,
                        report.conversion_rate,
                        report.load_time_ms,
                        report.page_title,
                        payload_json,
                    ),
                )
                conn.commit()

        await asyncio.to_thread(_write)

    async def get_report(self, report_id: str) -> Optional[SwarmReport]:
        """Fetch a persisted SwarmReport by ID."""
        if self._use_firestore and self._firestore_client is not None:
            doc_ref = self._firestore_client.collection(self._collection_name).document(report_id)
            snap = await doc_ref.get()
            if not snap.exists:
                return None
            return SwarmReport.model_validate(snap.to_dict())

        def _read() -> Optional[str]:
            with sqlite3.connect(self._sqlite_path) as conn:
                row = conn.execute(
                    "SELECT payload_json FROM reports WHERE report_id = ?",
                    (report_id,),
                ).fetchone()
                return row[0] if row else None

        payload = await asyncio.to_thread(_read)
        if not payload:
            return None
        return SwarmReport.model_validate_json(payload)

    async def list_reports(self, limit: int = 10) -> list[ReportSummary]:
        """List the most recent simulation summaries."""
        if self._use_firestore and self._firestore_client is not None:
            from google.cloud import firestore  # type: ignore

            query = (
                self._firestore_client.collection(self._collection_name)
                .order_by("created_at", direction=firestore.Query.DESCENDING)
                .limit(limit)
            )
            results: list[ReportSummary] = []
            async for doc in query.stream():
                raw = doc.to_dict() or {}
                results.append(
                    ReportSummary(
                        report_id=raw.get("report_id", doc.id),
                        target_url=raw.get("target_url", ""),
                        audience_preset=raw.get("audience_preset", "saas_buyers"),
                        capture_mode=raw.get("capture_mode", "playwright"),
                        simulation_mode=raw.get("simulation_mode", "gemini"),
                        conversion_rate=float(raw.get("conversion_rate", 0.0)),
                        load_time_ms=int(raw.get("load_time_ms", 0)),
                        page_title=raw.get("page_title", ""),
                        created_at=raw.get("created_at", ""),
                    )
                )
            return results

        def _list() -> list[tuple]:
            with sqlite3.connect(self._sqlite_path) as conn:
                return conn.execute(
                    """
                    SELECT report_id, target_url, audience_preset, capture_mode,
                           simulation_mode, conversion_rate, load_time_ms, page_title, created_at
                    FROM reports
                    ORDER BY created_at DESC
                    LIMIT ?
                    """,
                    (limit,),
                ).fetchall()

        rows = await asyncio.to_thread(_list)
        return [
            ReportSummary(
                report_id=r[0],
                target_url=r[1],
                audience_preset=r[2],
                capture_mode=r[3],
                simulation_mode=r[4],
                conversion_rate=float(r[5]),
                load_time_ms=int(r[6]),
                page_title=r[7],
                created_at=r[8],
            )
            for r in rows
        ]

