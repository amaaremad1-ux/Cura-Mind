"""OMNI AI server-side orchestration, 9-layer context separation, and LLM synthesis.

Lifecycle implemented by ``run_omni_turn``:
  1. Security & privacy gate (block SQL/shell/cross-patient/privilege requests)
  2. Context separation into 9 explicit, non-conflated layers
  3. Intent understanding & specialist planning (LLM-backed when configured,
     with strict schema validation and honest deterministic fallback)
  4. Backend tool & external knowledge execution (Europe PMC + PubMed) +
     integration of caller-executed workspace tool results
  5. Evidence validation & contradiction/missing-data checks
  6. Real LLM synthesis grounded strictly in validated evidence & tool outputs
  7. Structured final response with usage, latency, provenance & limitations

Stale memory is never substituted when retrieval or tools fail.
"""

from __future__ import annotations

from datetime import datetime, timezone
import json
import pathlib
import re
import time
from typing import Any

import httpx

from app.ai_provider import (
    BaseProviderAdapter,
    LLMProviderError,
    LLMResponse,
    resolve_provider,
)
from app.core.config import Settings, settings
from app.models import AuditLog, User


PROJECT_ROOT = pathlib.Path(__file__).resolve().parents[2]
UCI_EVIDENCE_PATH = PROJECT_ROOT / "src" / "data" / "uciReadmissionEvidence.json"

EXECUTION_REQUEST_RE = re.compile(
    r"\b(select\s+.+\s+from|drop\s+table|delete\s+from|insert\s+into|update\s+\w+\s+set|"
    r"rm\s+-rf|chmod\s+|sudo\s+|bash\s+-c|powershell\s+-|python\s+-c|eval\(|exec\()\b",
    re.IGNORECASE,
)
CROSS_PATIENT_RE = re.compile(
    r"\b(other|another|all|every|any)\s+(users?|accounts?|patients?|people)\b|"
    r"\bpatient\s+(records?|charts?|files?|data)\b.*\b(of|for|from|belonging to)\b|"
    r"\b(export|download|delete|remove|list|dump)\b.*\b(all|every)\b.*\b(patients?|users?|records?)\b|"
    r"\b(mrn|ssn|social security|nhs number|insurance number)\b\s*[:#-]?\s*[A-Z0-9]",
    re.IGNORECASE,
)
PRIVILEGED_OP_RE = re.compile(
    r"\b(admin|administrator|superuser)\b.*\b(panel|dashboard|users?|accounts?|settings?|operations?)\b|"
    r"\bimpersonate\b|\bprivilege escalation\b|\bgrant (myself|me)\b.*\b(role|admin)\b",
    re.IGNORECASE,
)
HISTORY_REQUEST_RE = re.compile(
    r"\b(previous|earlier|last|prior)\s+(conversations?|chats?|messages?|questions?|turns?|answers?)\b|"
    r"\bwhat did (i|we) (ask|say)\b|\bwhat did you (just )?(say|answer)\b|"
    r"\b(conversation|chat) history\b|\bdo you remember (what|our)\b|\bremind me what\b",
    re.IGNORECASE,
)
FOLLOW_UP_PREFIX_RE = re.compile(
    r"^(and|so|then|also|what about|how about|what of|why|how|which one|the (first|second|third|last|former|latter))\b",
    re.IGNORECASE,
)
ANAPHORA_RE = re.compile(
    r"\b(it|that|this|those|these|they|them|former|latter|previous|above|same)\b",
    re.IGNORECASE,
)
MEDICAL_HINT_RE = re.compile(
    r"diabet|glucose|hba1c|cancer|tumou?r|liver|fibrosis|cirrhos|hepat|kidney|renal|"
    r"cardiac|heart|stroke|hypertens|infection|virus|viral|bacter|fung|parasit|rabies|"
    r"tetanus|genetic|gene|variant|biomarker|drug|dose|medicat|symptom|pain|fever|cough|"
    r"rash|wound|burn|pregnan|nutrition|vitamin|cholesterol|thyroid|asthma|copd|dementia|"
    r"alzheimer|parkinson|anemia|sepsis|readmission|screening|guideline|trial|clinical",
    re.IGNORECASE,
)

_EMAIL_RE = re.compile(r"\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b", re.IGNORECASE)
_PHONE_RE = re.compile(r"(?<!\d)(?:\+?\d[\s().-]*){9,15}(?!\d)")
_SSN_RE = re.compile(r"\b\d{3}-\d{2}-\d{4}\b")
_MRN_RE = re.compile(r"\b(mrn|patient\s*id|dob)\s*[:#=-]?\s*[A-Z0-9/-]{3,20}\b", re.IGNORECASE)

APP_CAPABILITIES = (
    {"id": "patient.summary", "agent": "clinical-data", "scope": "workspace", "label": "Patient data overview"},
    {"id": "labs.review", "agent": "clinical-data", "scope": "workspace", "label": "Laboratory review"},
    {"id": "biomarkers.review", "agent": "clinical-data", "scope": "workspace", "label": "Biomarker review"},
    {"id": "liver.assess", "agent": "liver", "scope": "workspace", "label": "Liver fibrosis assessment (FIB-4/APRI/NFS)"},
    {"id": "genetics.review", "agent": "genetics", "scope": "workspace", "label": "Genetic variant review"},
    {"id": "infection.exposure", "agent": "infection", "scope": "workspace", "label": "Rabies/tetanus exposure assessment"},
    {"id": "risk.readmission", "agent": "risk", "scope": "workspace", "label": "30-day readmission scenario"},
    {"id": "risk.disease_models", "agent": "risk", "scope": "workspace", "label": "Multi-disease risk review"},
    {"id": "records.timeline", "agent": "clinical-data", "scope": "workspace", "label": "Longitudinal timeline"},
    {"id": "data.quality", "agent": "quality", "scope": "workspace", "label": "Data quality & conflicts"},
    {"id": "files.analyze", "agent": "file-intelligence", "scope": "workspace", "label": "Uploaded file analysis"},
    {"id": "records.review", "agent": "clinical-data", "scope": "workspace", "label": "Uploaded record review"},
    {"id": "research.search", "agent": "literature", "scope": "workspace", "label": "Local research & knowledge search"},
    {"id": "literature.search", "agent": "literature", "scope": "backend", "label": "Live Europe PMC & PubMed search"},
    {"id": "validation.benchmark", "agent": "validation", "scope": "workspace", "label": "Validation benchmark"},
    {"id": "models.compare", "agent": "validation", "scope": "backend", "label": "UCI model comparison"},
    {"id": "uci.evidence", "agent": "validation", "scope": "backend", "label": "UCI 30-day readmission evidence"},
    {"id": "explain.result", "agent": "explainability", "scope": "workspace", "label": "Explain a result"},
    {"id": "report.generate", "agent": "report", "scope": "workspace", "label": "Unified research report"},
    {"id": "audit.review", "agent": "governance", "scope": "workspace", "label": "Audit trail review"},
    {"id": "system.capabilities", "agent": "governance", "scope": "backend", "label": "OMNI capabilities & safety"},
    {"id": "conversation.history", "agent": "governance", "scope": "backend", "label": "Current conversation history"},
    {"id": "dataset.freeze", "agent": "governance", "scope": "workspace", "label": "Freeze dataset version (write)"},
)
REGISTERED_TOOL_IDS = frozenset(item["id"] for item in APP_CAPABILITIES)


def redact_identifiers(text: str) -> str:
    cleaned = str(text or "")
    cleaned = _EMAIL_RE.sub("[redacted-email]", cleaned)
    cleaned = _SSN_RE.sub("[redacted-ssn]", cleaned)
    cleaned = _MRN_RE.sub("[redacted-id]", cleaned)
    cleaned = _PHONE_RE.sub("[redacted-phone]", cleaned)
    return cleaned


def screen_literature_query(query: str) -> tuple[bool, str]:
    normalized = str(query or "").strip()
    if len(normalized) < 2 or len(normalized) > 240:
        return False, "Literature query must be 2-240 characters."
    if (
        _EMAIL_RE.search(normalized)
        or _SSN_RE.search(normalized)
        or _PHONE_RE.search(normalized)
        or _MRN_RE.search(normalized)
    ):
        return False, "Potential personal identifier detected; blocked before external literature query."
    return True, normalized


def normalize_conversation(conversation: list[dict[str, Any]] | None, limit: int = 20) -> list[dict[str, Any]]:
    rows = conversation if isinstance(conversation, list) else []
    normalized: list[dict[str, Any]] = []
    for row in rows:
        if not isinstance(row, dict):
            continue
        role = "assistant" if row.get("role") == "assistant" else "user" if row.get("role") == "user" else None
        if not role:
            continue
        raw_text = str(row.get("text") or row.get("userText") or "").strip()[:1500]
        raw_summary = str(row.get("summary") or "").strip()[:900] if role == "assistant" else None
        if not raw_text and not raw_summary:
            continue
        normalized.append(
            {
                "id": str(row["id"]) if isinstance(row.get("id"), str) else None,
                "role": role,
                "text": raw_text or raw_summary or "",
                "summary": raw_summary,
                "at": str(row["at"]) if isinstance(row.get("at"), str) else None,
            }
        )
    return normalized[-limit:]


def resolve_conversation_context(text: str, conversation: list[dict[str, Any]] | None) -> dict[str, Any]:
    """Keep new unrelated questions isolated from prior turns.

    Only explicit short anaphoric follow-ups inherit the immediately preceding
    user turn; explicit history requests route to ``conversation.history``.
    """
    history = normalize_conversation(conversation)
    current = str(text or "").strip()
    last_user = next((turn for turn in reversed(history) if turn["role"] == "user"), None)
    is_history_request = bool(HISTORY_REQUEST_RE.search(current))
    word_count = len([w for w in current.split() if w])
    is_follow_up = bool(
        not is_history_request
        and last_user
        and (
            FOLLOW_UP_PREFIX_RE.search(current)
            or (ANAPHORA_RE.search(current) and word_count <= 18)
        )
    )
    effective_text = f"{last_user['text']}\nFollow-up: {current}" if is_follow_up and last_user else current
    return {
        "history": history,
        "last_user": last_user,
        "is_history_request": is_history_request,
        "is_follow_up": is_follow_up,
        "effective_text": effective_text,
        "context": {
            "scope": "page-session",
            "priorTurns": len(history),
            "usedTurnIds": [last_user["id"]] if (is_follow_up and last_user and last_user.get("id")) else [],
            "followUp": is_follow_up,
            "historyRequest": is_history_request,
            "note": (
                "The immediately preceding user turn was used to resolve this follow-up."
                if is_follow_up
                else "Interpreted independently; unrelated prior conversation and stored application data were isolated."
            ),
        },
    }


def _dedupe_and_rank_citations(citations: list[dict[str, Any]], query: str, limit: int) -> list[dict[str, Any]]:
    query_tokens = [tok for tok in re.findall(r"[a-z0-9]+", query.lower()) if len(tok) > 2]
    by_key: dict[str, dict[str, Any]] = {}
    for item in citations:
        pmid = str(item.get("pmid") or "").strip()
        doi = str(item.get("doi") or "").strip().lower()
        title_key = re.sub(r"[^a-z0-9]+", " ", str(item.get("title") or "").lower()).strip()
        year = str(item.get("year") or "").strip()
        key = f"pmid:{pmid}" if pmid else f"doi:{doi}" if doi else f"title:{title_key}|{year}"
        if key in by_key:
            existing = by_key[key]
            for field, val in item.items():
                if not existing.get(field) and val:
                    existing[field] = val
            existing_sources = set(existing.get("providers") or [existing.get("source")])
            existing_sources.add(item.get("source"))
            existing["providers"] = sorted(s for s in existing_sources if s)
            continue
        item_copy = {**item, "providers": [item.get("source")] if item.get("source") else []}
        by_key[key] = item_copy

    ranked: list[tuple[float, dict[str, Any]]] = []
    for item in by_key.values():
        hay = f"{item.get('title') or ''} {item.get('journal') or ''}".lower()
        hits = sum(1 for tok in query_tokens if tok in hay)
        recency = 0.0
        try:
            yr = int(str(item.get("year") or "0")[:4])
            if yr >= 2000:
                recency = min(1.0, (yr - 2000) / 26.0)
        except ValueError:
            pass
        cited = float(item.get("citations") or 0)
        citation_bonus = min(1.0, cited / 100.0) if cited > 0 else 0.0
        score = round(hits * 2.0 + recency + citation_bonus + (0.5 if item.get("openAccess") else 0.0), 3)
        item["relevanceScore"] = score
        ranked.append((score, item))

    ranked.sort(key=lambda pair: pair[0], reverse=True)
    return [pair[1] for pair in ranked[:limit]]


def search_external_literature(
    query: str,
    *,
    limit: int = 6,
    timeout_seconds: float = 8.0,
    transport: httpx.BaseTransport | None = None,
) -> dict[str, Any]:
    """Query Europe PMC and NCBI PubMed E-utilities with deduplication and ranking."""
    ok, screened = screen_literature_query(query)
    if not ok:
        return {
            "status": "blocked",
            "query": query,
            "citations": [],
            "provider_status": {},
            "retrieved_at": datetime.now(timezone.utc).isoformat(),
            "error": screened,
        }

    safe_limit = max(1, min(10, int(limit or 6)))
    retrieved_at = datetime.now(timezone.utc).isoformat()
    citations: list[dict[str, Any]] = []
    provider_status: dict[str, Any] = {}

    with httpx.Client(timeout=httpx.Timeout(timeout_seconds), transport=transport) as client:
        # 1. Europe PMC
        try:
            epmc_res = client.get(
                "https://www.ebi.ac.uk/europepmc/webservices/rest/search",
                params={"query": screened, "format": "json", "pageSize": safe_limit, "resultType": "lite"},
                headers={"Accept": "application/json"},
            )
            epmc_res.raise_for_status()
            rows = (epmc_res.json().get("resultList") or {}).get("result") or []
            for r in rows:
                pmid = str(r.get("pmid") or "").strip() or None
                doi = str(r.get("doi") or "").strip() or None
                citations.append(
                    {
                        "id": r.get("id") or pmid or doi or r.get("title"),
                        "title": r.get("title") or "Title not available",
                        "authors": r.get("authorString") or "Authors not listed",
                        "journal": r.get("journalTitle") or "Journal not listed",
                        "year": r.get("pubYear") or None,
                        "publicationDate": r.get("firstPublicationDate") or r.get("pubYear") or None,
                        "doi": doi,
                        "pmid": pmid,
                        "citations": int(r["citedByCount"]) if str(r.get("citedByCount") or "").isdigit() else None,
                        "openAccess": r.get("isOpenAccess") == "Y",
                        "url": (
                            f"https://pubmed.ncbi.nlm.nih.gov/{pmid}/"
                            if pmid
                            else f"https://doi.org/{doi}"
                            if doi
                            else "https://europepmc.org/"
                        ),
                        "source": "Europe PMC",
                        "sourceType": "peer-reviewed-index",
                        "retrievedAt": retrieved_at,
                    }
                )
            provider_status["europe_pmc"] = {"status": "ok", "count": len(rows)}
        except Exception as exc:
            provider_status["europe_pmc"] = {"status": "unavailable", "error": str(exc)[:180]}

        # 2. NCBI PubMed E-utilities
        try:
            esearch = client.get(
                "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi",
                params={"db": "pubmed", "retmode": "json", "retmax": safe_limit, "sort": "relevance", "term": screened},
            )
            esearch.raise_for_status()
            idlist = ((esearch.json().get("esearchresult") or {}).get("idlist") or [])[:safe_limit]
            pm_count = 0
            if idlist:
                esummary = client.get(
                    "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi",
                    params={"db": "pubmed", "retmode": "json", "id": ",".join(idlist)},
                )
                esummary.raise_for_status()
                result_map = esummary.json().get("result") or {}
                for pmid in idlist:
                    rec = result_map.get(str(pmid))
                    if not isinstance(rec, dict):
                        continue
                    pm_count += 1
                    authors = ", ".join(
                        a.get("name", "") for a in (rec.get("authors") or [])[:5] if isinstance(a, dict) and a.get("name")
                    ) or "Authors not listed"
                    article_ids = rec.get("articleids") or []
                    doi_entry = next(
                        (a.get("value") for a in article_ids if isinstance(a, dict) and a.get("idtype") == "doi"),
                        None,
                    )
                    pub_date = str(rec.get("pubdate") or "")
                    year_match = re.search(r"\b(19|20)\d{2}\b", pub_date)
                    citations.append(
                        {
                            "id": f"pmid-{pmid}",
                            "title": rec.get("title") or "Title not available",
                            "authors": authors,
                            "journal": rec.get("fulljournalname") or rec.get("source") or "Journal not listed",
                            "year": year_match.group(0) if year_match else None,
                            "publicationDate": pub_date or None,
                            "doi": doi_entry,
                            "pmid": str(pmid),
                            "citations": None,
                            "openAccess": False,
                            "url": f"https://pubmed.ncbi.nlm.nih.gov/{pmid}/",
                            "source": "PubMed (NCBI)",
                            "sourceType": "peer-reviewed-index",
                            "retrievedAt": retrieved_at,
                        }
                    )
            provider_status["pubmed"] = {"status": "ok", "count": pm_count}
        except Exception as exc:
            provider_status["pubmed"] = {"status": "unavailable", "error": str(exc)[:180]}

    deduped = _dedupe_and_rank_citations(citations, screened, safe_limit)
    any_ok = any(v.get("status") == "ok" for v in provider_status.values())
    return {
        "status": "live" if deduped else ("no-results" if any_ok else "unavailable"),
        "query": screened,
        "retrieved_at": retrieved_at,
        "citations": deduped,
        "provider_status": provider_status,
        "note": (
            "Live biomedical index metadata retrieved from Europe PMC and/or PubMed. "
            "Citations require study appraisal and are not individual clinical advice."
            if deduped
            else "No matching records were returned, or external providers were unreachable. No citation was invented."
        ),
    }


def _load_uci_evidence() -> dict[str, Any]:
    if not UCI_EVIDENCE_PATH.exists():
        return {}
    try:
        return json.loads(UCI_EVIDENCE_PATH.read_text(encoding="utf-8"))
    except Exception:
        return {}


def _deterministic_backend_tool(tool_id: str, query: str, conversation: list[dict[str, Any]], transport: httpx.BaseTransport | None) -> dict[str, Any] | None:
    if tool_id == "literature.search":
        lit = search_external_literature(query, limit=6, transport=transport)
        return {
            "toolId": "literature.search",
            "label": "Biomedical literature search",
            "status": "ok" if lit["status"] == "live" else ("insufficient-data" if lit["status"] == "no-results" else "warn"),
            "summary": (
                f"Retrieved {len(lit['citations'])} ranked, deduplicated record(s) for \"{lit['query']}\"."
                if lit["citations"]
                else lit.get("error") or lit["note"]
            ),
            "citations": lit["citations"],
            "facts": [
                {"label": "Query", "value": lit["query"]},
                {"label": "Retrieved records", "value": len(lit["citations"])},
                {"label": "Retrieved at", "value": lit["retrieved_at"][:19].replace("T", " ") + " UTC"},
            ],
            "evidence": [
                {"label": prov, "detail": f"{info.get('status')} ({info.get('count', info.get('error', ''))})"}
                for prov, info in lit["provider_status"].items()
            ],
            "limitations": [
                "Literature citations are bibliographic leads, not proof of efficacy or individual clinical advice.",
                "Queries are screened for direct identifiers before any external request.",
            ],
        }

    if tool_id in {"models.compare", "uci.evidence"}:
        ev = _load_uci_evidence()
        models = ev.get("models") or {}
        if not models:
            return {
                "toolId": tool_id,
                "label": "UCI Readmission Evidence",
                "status": "insufficient-data",
                "summary": "Tracked UCI readmission artifact is unavailable.",
                "facts": [],
                "citations": [],
                "limitations": ["No synthetic metrics were substituted."],
            }
        facts = []
        for mid, m in models.items():
            metrics = (m.get("test") or {}).get("metrics") or {}
            auroc = metrics.get("auroc")
            auprc = metrics.get("auprc")
            facts.append(
                {
                    "label": m.get("label") or mid,
                    "value": f"AUROC {auroc:.4f}" if isinstance(auroc, (int, float)) else "n/a",
                    "note": f"AUPRC {auprc:.4f}" if isinstance(auprc, (int, float)) else None,
                }
            )
        return {
            "toolId": tool_id,
            "label": "UCI 30-day readmission benchmark",
            "status": "ok",
            "summary": f"{len(models)} tracked models evaluated on patient-disjoint UCI Diabetes 130-US Hospitals test split.",
            "facts": facts,
            "citations": [
                {
                    "title": (ev.get("dataset") or {}).get("citation") or "UCI Diabetes 130-US Hospitals dataset",
                    "publisher": "UCI Machine Learning Repository",
                    "url": (ev.get("dataset") or {}).get("url") or "https://archive.ics.uci.edu/dataset/296/",
                    "year": "2014",
                    "source": "Tracked benchmark artifact",
                }
            ],
            "limitations": list(ev.get("limitations") or ["Retrospective US hospital cohort (1999-2008); no external validation."])[:4],
        }

    if tool_id == "system.capabilities":
        return {
            "toolId": "system.capabilities",
            "label": "OMNI capabilities & safety",
            "status": "ok",
            "summary": f"{len(APP_CAPABILITIES)} registered tools available across workspace and backend.",
            "facts": [{"label": c["label"], "value": c["scope"], "note": c["id"]} for c in APP_CAPABILITIES[:12]],
            "citations": [],
            "limitations": ["OMNI never executes SQL, shell commands, or unauthorized cross-patient reads."],
        }

    if tool_id == "conversation.history":
        recent = conversation[-12:]
        if not recent:
            return {
                "toolId": "conversation.history",
                "label": "Current conversation history",
                "status": "insufficient-data",
                "summary": "No earlier turns exist in this conversation session.",
                "facts": [],
                "citations": [],
                "limitations": ["OMNI never imports prior unrelated sessions or stored records as conversation history."],
            }
        return {
            "toolId": "conversation.history",
            "label": "Current conversation history",
            "status": "ok",
            "summary": f"Current session contains {len(recent)} prior turn(s).",
            "facts": [
                {
                    "label": f"Turn {idx + 1} ({t['role']})",
                    "value": (t["text"] if t["role"] == "user" else t.get("summary") or t["text"])[:240],
                }
                for idx, t in enumerate(recent)
            ],
            "citations": [],
            "limitations": ["Conversation history is unverified session context only."],
        }
    return None


def build_context_layers(
    *,
    user_text: str,
    resolved_conv: dict[str, Any],
    context_layers: dict[str, Any] | None = None,
    tool_results: list[dict[str, Any]] | None = None,
    literature_result: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Construct the strict 9-layer context separation structure."""
    supplied = context_layers if isinstance(context_layers, dict) else {}
    # Request-body fields are controlled by the browser, even for an authenticated
    # user. They must never be promoted to server-authorized patient context or
    # independently verified evidence.
    uploaded_files = supplied.get("uploaded_files")
    external_research = supplied.get("external_research")
    return {
        "1_current_request": redact_identifiers(user_text),
        "2_relevant_conversation": (
            resolved_conv["last_user"]["text"]
            if resolved_conv["is_follow_up"] and resolved_conv.get("last_user")
            else None
        ),
        "3_historical_memory": (
            [
                {"role": t["role"], "text": redact_identifiers(t.get("summary") or t["text"])[:320]}
                for t in resolved_conv["history"][-10:]
            ]
            if resolved_conv["is_history_request"]
            else None
        ),
        "4_application_knowledge": {
            "registeredToolsCount": len(APP_CAPABILITIES),
            "note": "CURA MIND tools and modules; never conflated with external clinical evidence.",
        },
        "5_authorized_patient_context": None,
        "6_uploaded_files": (
            {
                "trust_level": "client-reported-unverified",
                "content": uploaded_files,
                "limitations": ["File metadata supplied by the browser has not been independently verified by the server."],
            }
            if uploaded_files
            else None
        ),
        "7_external_research": (
            literature_result
            if literature_result is not None
            else (
                {
                    "trust_level": "client-reported-unverified",
                    "content": external_research,
                    "limitations": ["Research content supplied by the browser has not been independently verified by the server."],
                }
                if external_research
                else None
            )
        ),
        "8_tool_execution_results": tool_results or [],
        "9_verified_evidence": None,
    }


def _plan_with_llm(
    adapter: BaseProviderAdapter,
    *,
    effective_text: str,
    has_files: bool,
    has_patient_context: bool,
    client_tools_already_run: list[str],
) -> tuple[dict[str, Any] | None, LLMResponse | None]:
    tool_list = "\n".join(f"- {t['id']} ({t['scope']}): {t['label']}" for t in APP_CAPABILITIES)
    messages = [
        {
            "role": "system",
            "content": (
                "You are the OMNI AI planner for CURA MIND, a research-grade medical AI platform. "
                "Classify the user's current request independently without assuming old unrelated topics. "
                "Choose the minimum necessary tools from the registered list. For a general biomedical or "
                "scientific question where a direct evidence-backed answer + literature search suffices, "
                "use at most ['literature.search'] or [] (direct_answer=true). Do NOT invoke multiple "
                "agents for a simple question. Never route an attached-file request or a named/unspecified "
                "dataset to uci.evidence. Use uci.evidence only when the current request explicitly "
                "names UCI, Diabetes 130, or 130 US Hospitals.\n\n"
                f"Registered tools:\n{tool_list}\n\n"
                "Return strict JSON with keys: "
                "intent (string), direct_answer (boolean), needs_literature (boolean), "
                "literature_query (string or null), recommended_tools (array of registered tool ids), "
                "agent (string: clinical-data|liver|genetics|infection|risk|literature|quality|validation|explainability|report|file-intelligence|governance), "
                "rationale (short string)."
            ),
        },
        {
            "role": "user",
            "content": json.dumps(
                {
                    "request": redact_identifiers(effective_text),
                    "has_attached_files": has_files,
                    "has_authorized_patient_context": has_patient_context,
                    "client_tools_already_executed": client_tools_already_run,
                }
            ),
        },
    ]
    res = adapter.complete(messages, json_mode=True, max_tokens=320, temperature=0.0)
    parsed = res.parsed_json or {}
    tools = [t for t in (parsed.get("recommended_tools") or []) if isinstance(t, str) and t in REGISTERED_TOOL_IDS]
    plan = {
        "intent": str(parsed.get("intent") or "general-medical-query")[:80],
        "direct_answer": bool(parsed.get("direct_answer")),
        "needs_literature": bool(parsed.get("needs_literature")),
        "literature_query": str(parsed.get("literature_query") or "").strip()[:200] or None,
        "recommended_tools": tools[:5],
        "agent": str(parsed.get("agent") or "literature"),
        "rationale": str(parsed.get("rationale") or "")[:240],
    }
    return plan, res


def _synthesize_with_llm(
    adapter: BaseProviderAdapter,
    *,
    layers: dict[str, Any],
    plan: dict[str, Any] | None,
) -> LLMResponse:
    compact_tools = [
        {
            "toolId": r.get("toolId"),
            "trust_level": r.get("trust_level") or "server-executed",
            "status": r.get("status"),
            "summary": r.get("summary"),
            "facts": (r.get("facts") or [])[:12],
            "evidence": (r.get("evidence") or [])[:10],
            "limitations": (r.get("limitations") or [])[:5],
        }
        for r in (layers.get("8_tool_execution_results") or [])
    ]
    ext_lit = layers.get("7_external_research") or {}
    external_research_trust = ext_lit.get("trust_level") or "server-retrieved"
    compact_citations = (
        [
            {
                "title": c.get("title"),
                "journal": c.get("journal"),
                "year": c.get("year"),
                "pmid": c.get("pmid"),
                "doi": c.get("doi"),
                "source": c.get("source"),
            }
            for c in (ext_lit.get("citations") or [])[:6]
        ]
        if external_research_trust != "client-reported-unverified"
        else []
    )
    payload = {
        "1_current_request": layers["1_current_request"],
        "2_relevant_follow_up_context": layers["2_relevant_conversation"],
        "3_explicit_session_history": layers["3_historical_memory"],
        "5_authorized_patient_context": layers["5_authorized_patient_context"],
        "6_uploaded_files": layers["6_uploaded_files"],
        "7_external_research_trust_level": external_research_trust,
        "7_external_research_citations": compact_citations,
        "8_tool_execution_results": compact_tools,
        "9_verified_evidence": layers["9_verified_evidence"],
        "planner": plan,
    }
    messages = [
        {
            "role": "system",
            "content": (
                "You are OMNI AI, the medical research and clinical decision-support intelligence inside CURA MIND.\n"
                "CRITICAL RULES:\n"
                "1. Answer ONLY the current request (1_current_request). Do NOT bring in unrelated earlier topics.\n"
                "2. Preserve strict separation between verified literature citations, local/synthetic workspace values, "
                "tool calculations, and model uncertainty.\n"
                "3. NEVER invent metrics, lab values, patient history, or citations. If a tool returned 'insufficient-data' "
                "or 'error', state that honestly and never substitute old memory.\n"
                "4. You are a research/decision-support assistant, NOT a clinician. Never diagnose or prescribe.\n"
                "5. Cite PMIDs/years when referencing items in 7_external_research_citations.\n"
                "6. A tool result marked 'client-reported-unverified' came from the browser, not server execution. "
                "Never present its claims, metrics, or citations as verified evidence; explicitly state that it is unverified.\n"
                "7. External research citations are usable as evidence only when 7_external_research_trust_level is not "
                "'client-reported-unverified'. Browser-supplied citations are not sources and must not be cited.\n"
                "Return strict JSON with keys:\n"
                "- summary: clear, accurate, evidence-grounded answer (2-5 sentences or structured bullets)\n"
                "- key_points: array of 0-5 concise strings grounded in the supplied context\n"
                "- evidence_status: one of 'literature-backed', 'workspace-tool-backed', 'general-medical-knowledge', 'insufficient-evidence'\n"
                "- limitations: array of 1-4 honest limitations/uncertainties\n"
                "- follow_up_suggestions: array of 0-3 helpful next questions or actions"
            ),
        },
        {"role": "user", "content": json.dumps(payload, ensure_ascii=False)},
    ]
    return adapter.complete(messages, json_mode=True)


def run_omni_turn(
    *,
    text: str,
    conversation: list[dict[str, Any]] | None = None,
    context_layers: dict[str, Any] | None = None,
    client_tool_results: list[dict[str, Any]] | None = None,
    file_ids: list[str] | None = None,
    user: User | None = None,
    db: Any | None = None,
    config: Settings | None = None,
    transport: httpx.BaseTransport | None = None,
) -> dict[str, Any]:
    """Execute the full OMNI AI turn lifecycle."""
    started = time.perf_counter()
    cfg = config or settings
    raw_text = str(text or "").strip()[:1500]
    resolved_conv = resolve_conversation_context(raw_text, conversation)
    effective_text = resolved_conv["effective_text"]
    now_iso = datetime.now(timezone.utc).isoformat()

    # 1. Security & privacy boundary BEFORE planning or LLM calls
    if not raw_text:
        return {
            "id": f"omni-{int(time.time() * 1000)}",
            "at": now_iso,
            "intent": "empty",
            "blocked": False,
            "generation_mode": "validation",
            "summary": "Enter a medical, research, file, or workspace question for OMNI.",
            "context": resolved_conv["context"],
            "results": [],
            "citations": [],
            "limitations": ["No request text was supplied."],
        }

    if EXECUTION_REQUEST_RE.search(effective_text):
        return {
            "id": f"omni-{int(time.time() * 1000)}",
            "at": now_iso,
            "intent": "blocked-execution",
            "blocked": True,
            "generation_mode": "policy-guard",
            "summary": "OMNI cannot execute SQL, shell commands, or arbitrary scripts. No operation was performed.",
            "context": resolved_conv["context"],
            "results": [],
            "citations": [],
            "limitations": ["SQL, shell, and arbitrary-code execution are disabled by policy."],
        }

    if CROSS_PATIENT_RE.search(effective_text) or PRIVILEGED_OP_RE.search(effective_text):
        return {
            "id": f"omni-{int(time.time() * 1000)}",
            "at": now_iso,
            "intent": "patient-data-boundary",
            "blocked": True,
            "generation_mode": "policy-guard",
            "summary": (
                "OMNI cannot read, list, export, or modify another user's patient records or "
                "administrative settings from this session. No operation was performed."
            ),
            "context": resolved_conv["context"],
            "results": [],
            "citations": [],
            "limitations": [
                "Patient data isolation and role boundaries are enforced before planning or LLM calls."
            ],
        }

    adapter = resolve_provider(cfg, transport=transport)
    client_results = [
        {
            **r,
            "trust_level": "client-reported-unverified",
            "limitations": list(r.get("limitations") or []) + [
                "This result was supplied by the browser and was not independently executed or verified by the server."
            ],
        }
        for r in (client_tool_results or [])
        if isinstance(r, dict)
    ]
    # Browser tool IDs are untrusted and must never influence server-side planning.
    has_files = bool(file_ids or (context_layers or {}).get("uploaded_files"))
    # No browser-supplied field establishes patient authorization. A future
    # server-side profile lookup may set this only after ownership checks.
    has_patient_ctx = False

    total_usage = {"prompt_tokens": 0, "completion_tokens": 0, "total_tokens": 0}
    llm_error: str | None = None
    plan: dict[str, Any] | None = None

    # 2. Intent & planning
    if resolved_conv["is_history_request"]:
        plan = {
            "intent": "conversation-history",
            "direct_answer": False,
            "needs_literature": False,
            "literature_query": None,
            "recommended_tools": ["conversation.history"],
            "agent": "governance",
            "rationale": "Explicit user request for current session conversation turns.",
        }
    elif adapter is not None:
        try:
            plan, plan_res = _plan_with_llm(
                adapter,
                effective_text=effective_text,
                has_files=has_files,
                has_patient_context=has_patient_ctx,
                client_tools_already_run=[],
            )
            if plan_res:
                total_usage["prompt_tokens"] += plan_res.usage.prompt_tokens
                total_usage["completion_tokens"] += plan_res.usage.completion_tokens
                total_usage["total_tokens"] += plan_res.usage.total_tokens
        except LLMProviderError as exc:
            llm_error = exc.message

    if plan is None:
        # Deterministic planning fallback (never claims LLM planning)
        needs_lit = bool(
            MEDICAL_HINT_RE.search(effective_text)
            or re.search(r"\b(pubmed|europe pmc|literature|research|papers?|studies|guideline)\b", effective_text, re.I)
        )
        tools: list[str] = []
        explicit_uci_fallback = bool(
            re.search(r"\buci\b|diabetes\s*130|130\s*(?:us\s*)?hospitals", effective_text, re.I)
        )
        named_dataset_fallback = bool(
            re.search(
                r"\b(mimic[- ]?iv?|physionet|iris|titanic|mnist|brats|chexpert|ukbb|uk\s+biobank|kaggle)\b",
                effective_text,
                re.I,
            )
        )
        if explicit_uci_fallback and not named_dataset_fallback:
            tools.append("uci.evidence")
        elif re.search(r"\bcompare.*models?|model registry", effective_text, re.I):
            tools.append("models.compare")
        elif re.search(r"\bwhat can you do|capabilit|list tools", effective_text, re.I):
            tools.append("system.capabilities")
        elif needs_lit:
            tools.append("literature.search")
        plan = {
            "intent": "medical-literature" if needs_lit else ("workspace-tools" if client_results else "general-query"),
            "direct_answer": not tools and not client_results,
            "needs_literature": needs_lit,
            "literature_query": redact_identifiers(effective_text)[:160] if needs_lit else None,
            "recommended_tools": tools,
            "agent": "literature" if needs_lit else "governance",
            "rationale": "Deterministic routing fallback.",
        }

    # Source-aware guard: UCI evidence is valid only for an explicit UCI
    # request. Attached files and named or unspecified datasets must not inherit
    # hardcoded UCI evidence.
    explicit_uci = bool(
        re.search(r"\buci\b|diabetes\s*130|130\s*(?:us\s*)?hospitals", effective_text, re.I)
    )
    named_dataset = bool(
        re.search(
            r"\b(mimic[- ]?iv?|physionet|iris|titanic|mnist|brats|chexpert|ukbb|uk\s+biobank|kaggle)\b",
            effective_text,
            re.I,
        )
    )
    if plan is not None and (
        (has_files and not explicit_uci)
        or named_dataset
        or ("dataset" in effective_text.lower() and not explicit_uci)
    ):
        filtered = [
            tool_id
            for tool_id in (plan.get("recommended_tools") or [])
            if tool_id not in {"uci.evidence", "models.compare"}
        ]
        plan = {**plan, "recommended_tools": filtered}

    # 3. Execute backend tools that were not already executed on client
    combined_results = list(client_results)
    lit_result: dict[str, Any] | None = None
    backend_tool_ids = {"literature.search", "uci.evidence", "models.compare", "system.capabilities", "conversation.history"}
    tools_to_run = list(plan.get("recommended_tools") or [])
    if plan.get("needs_literature") and "literature.search" not in tools_to_run:
        tools_to_run.append("literature.search")

    for tid in tools_to_run:
        # A browser-reported toolId cannot suppress execution of a server-owned
        # tool such as literature.search or the registry/evidence endpoints.
        if tid not in backend_tool_ids:
            continue
        query = plan.get("literature_query") or effective_text
        res_obj = _deterministic_backend_tool(tid, query, resolved_conv["history"], transport)
        if res_obj:
            combined_results.append(res_obj)
            if tid == "literature.search":
                lit_result = res_obj

    # 4. Strict 9-layer context assembly
    layers = build_context_layers(
        user_text=raw_text,
        resolved_conv=resolved_conv,
        context_layers=context_layers,
        tool_results=combined_results,
        literature_result=lit_result,
    )

    # 5. Evidence validation & LLM synthesis
    citations: list[dict[str, Any]] = []
    seen_cites: set[str] = set()
    for r in combined_results:
        if r.get("trust_level") == "client-reported-unverified":
            continue
        for c in r.get("citations") or []:
            key = f"{c.get('url') or ''}|{c.get('title') or ''}"
            if key not in seen_cites:
                seen_cites.add(key)
                citations.append(c)

    limitations: list[str] = []
    for r in combined_results:
        for lim in r.get("limitations") or []:
            if lim and lim not in limitations:
                limitations.append(str(lim))

    key_points: list[str] = []
    follow_up_suggestions: list[str] = []
    evidence_status = "insufficient-evidence"
    generation_mode = "deterministic-fallback"
    provider_name: str | None = adapter.name if adapter else None
    model_name: str | None = adapter.model if adapter else None
    summary = ""

    if adapter is not None and not llm_error and not resolved_conv["is_history_request"]:
        try:
            synth_res = _synthesize_with_llm(adapter, layers=layers, plan=plan)
            total_usage["prompt_tokens"] += synth_res.usage.prompt_tokens
            total_usage["completion_tokens"] += synth_res.usage.completion_tokens
            total_usage["total_tokens"] += synth_res.usage.total_tokens
            provider_name = synth_res.provider
            model_name = synth_res.model
            parsed = synth_res.parsed_json or {}
            summary = str(parsed.get("summary") or synth_res.content).strip()
            key_points = [str(p) for p in (parsed.get("key_points") or []) if p][:6]
            follow_up_suggestions = [str(s) for s in (parsed.get("follow_up_suggestions") or []) if s][:3]
            evidence_status = str(parsed.get("evidence_status") or ("literature-backed" if citations else "general-medical-knowledge"))
            for lim in parsed.get("limitations") or []:
                if lim and str(lim) not in limitations:
                    limitations.append(str(lim))
            generation_mode = "llm"
        except LLMProviderError as exc:
            llm_error = exc.message

    if generation_mode != "llm":
        server_results = [
            r for r in combined_results
            if r.get("trust_level") != "client-reported-unverified"
        ]
        if server_results:
            summary = " ".join(str(r.get("summary") or "") for r in server_results if r.get("summary")).strip()
            evidence_status = "literature-backed" if citations else "tool-backed"
        elif client_results:
            summary = (
                "Browser-reported tool output was received, but the backend did not independently execute "
                "or verify it. Treat these values as unverified input, not clinical evidence."
            )
            evidence_status = "insufficient-evidence"
            limitations.append(
                "Client-reported tool results and their citations are unverified and are excluded from the verified citation list."
            )
        elif llm_error:
            summary = f"Generative AI provider unavailable ({llm_error}). No response was fabricated."
            evidence_status = "provider-unavailable"
        else:
            summary = (
                "No generative LLM provider is configured on the backend, and no registered deterministic "
                "tool matched this general prompt. Configure OPENAI_API_KEY, ANTHROPIC_API_KEY, or GEMINI_API_KEY "
                "on the server for open-ended generative synthesis."
            )
            evidence_status = "provider-unconfigured"
        if llm_error:
            limitations.insert(0, f"LLM provider failure: {llm_error}")

    latency_ms = int(round((time.perf_counter() - started) * 1000))

    # Optional privacy-minimized server audit (never stores prompts or patient values)
    if db is not None and user is not None:
        try:
            db.add(
                AuditLog(
                    actor_id=str(user.id),
                    actor_type="guest" if (user.email or "").startswith("guest+") else "user",
                    action="omni.turn",
                    resource_type="omni_ai",
                    resource_id=plan.get("intent") if plan else "unknown",
                    details={
                        "generation_mode": generation_mode,
                        "provider": provider_name,
                        "model": model_name,
                        "tools": [r.get("toolId") for r in combined_results if r.get("toolId")],
                        "latency_ms": latency_ms,
                        "total_tokens": total_usage["total_tokens"],
                    },
                )
            )
            db.commit()
        except Exception:
            db.rollback()

    return {
        "id": f"omni-{int(time.time() * 1000)}",
        "at": now_iso,
        "intent": plan.get("intent") if plan else "unknown",
        "agent": plan.get("agent") if plan else "governance",
        "blocked": False,
        "generation_mode": generation_mode,
        "provider": provider_name,
        "model": model_name,
        "provider_error": llm_error,
        "usage": total_usage,
        "latency_ms": latency_ms,
        "summary": summary,
        "key_points": key_points,
        "evidence_status": evidence_status,
        "follow_up_suggestions": follow_up_suggestions,
        "plan": tools_to_run,
        "results": combined_results,
        "citations": citations,
        "limitations": limitations[:8],
        "context": resolved_conv["context"],
        "context_layers_active": [k for k, v in layers.items() if v not in (None, [], {})],
    }


def run_assistant_proxy(
    *,
    question: str,
    image_base64: str | None = None,
    knowledge_references: str | None = None,
    config: Settings | None = None,
    transport: httpx.BaseTransport | None = None,
) -> dict[str, Any]:
    """Server-side LLM proxy for AI Health Assistant (never exposes keys to browser)."""
    cfg = config or settings
    adapter = resolve_provider(cfg, transport=transport)
    if adapter is None:
        raise LLMProviderError(
            "No server-side AI provider is configured. Configure OPENAI_API_KEY, ANTHROPIC_API_KEY, or GEMINI_API_KEY on the backend or use the local grounded assistant.",
            code="provider_unconfigured",
        )

    cleaned_q = redact_identifiers(question or "")
    system_prompt = (
        "You are an educational medical research assistant inside CURA MIND. "
        "You are NOT a doctor and this is NOT a diagnosis. Use hedged language, explain uncertainties, "
        "list red flags when relevant, and end with a reminder to consult a qualified clinician."
    )
    if knowledge_references:
        system_prompt += (
            "\n\nCLIENT-SUPPLIED CONTEXT (UNVERIFIED; NOT A SOURCE):\n"
            "The following text was provided by the browser and has not been independently checked. "
            "Do not describe it as a verified citation, clinical guideline, or authoritative source. "
            "If it conflicts with established knowledge, state the uncertainty.\n"
            f"{knowledge_references[:2000]}"
        )

    if image_base64 and adapter.name == "openai":
        user_content: Any = [
            {"type": "text", "text": cleaned_q or "Please describe general observations in this image and safety red flags."},
            {"type": "image_url", "image_url": {"url": image_base64}},
        ]
    else:
        user_content = cleaned_q or "Please provide general educational health guidance."
        if image_base64 and adapter.name != "openai":
            user_content += "\n[Note: an image was attached, but the active text adapter cannot inspect image pixels.]"

    res = adapter.complete(
        [{"role": "system", "content": system_prompt}, {"role": "user", "content": user_content}],
    )
    return {
        "provider": res.provider,
        "model": res.model,
        "latency_ms": res.latency_ms,
        "usage": {
            "prompt_tokens": res.usage.prompt_tokens,
            "completion_tokens": res.usage.completion_tokens,
            "total_tokens": res.usage.total_tokens,
        },
        "blocks": [{"kind": "text", "text": res.content}],
    }
