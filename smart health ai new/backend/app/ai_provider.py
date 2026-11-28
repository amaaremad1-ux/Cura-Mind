"""Backend LLM provider adapters, health checks, retries, and usage tracking.

Secrets are read strictly from server Settings and are never returned in any
API payload or log. When no provider is configured or an upstream provider fails,
this module surfaces an explicit unavailable/error status rather than fabricating
a generative response.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timezone
import json
import threading
import time
from typing import Any

import httpx

from app.core.config import Settings, settings


class LLMProviderError(Exception):
    """Explicit failure from a configured LLM provider."""

    def __init__(
        self,
        message: str,
        *,
        code: str = "provider_error",
        status_code: int | None = None,
        retryable: bool = False,
        provider: str | None = None,
    ):
        super().__init__(message)
        self.message = message
        self.code = code
        self.status_code = status_code
        self.retryable = retryable
        self.provider = provider


@dataclass(frozen=True)
class LLMUsage:
    prompt_tokens: int = 0
    completion_tokens: int = 0
    total_tokens: int = 0


@dataclass(frozen=True)
class LLMResponse:
    provider: str
    model: str
    content: str
    usage: LLMUsage
    latency_ms: int
    finish_reason: str | None = None
    request_id: str | None = None
    attempts: int = 1
    parsed_json: dict[str, Any] | None = None


@dataclass
class _ProviderStats:
    requests: int = 0
    successes: int = 0
    failures: int = 0
    prompt_tokens: int = 0
    completion_tokens: int = 0
    total_tokens: int = 0
    total_latency_ms: int = 0
    last_error: str | None = None
    last_success_at: str | None = None


class UsageTracker:
    """Thread-safe in-memory usage and latency telemetry per provider."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._stats: dict[str, _ProviderStats] = {}

    def record_success(self, provider: str, usage: LLMUsage, latency_ms: int) -> None:
        with self._lock:
            stat = self._stats.setdefault(provider, _ProviderStats())
            stat.requests += 1
            stat.successes += 1
            stat.prompt_tokens += max(0, int(usage.prompt_tokens))
            stat.completion_tokens += max(0, int(usage.completion_tokens))
            stat.total_tokens += max(0, int(usage.total_tokens))
            stat.total_latency_ms += max(0, int(latency_ms))
            stat.last_error = None
            stat.last_success_at = datetime.now(timezone.utc).isoformat()

    def record_failure(self, provider: str, error: str, latency_ms: int = 0) -> None:
        with self._lock:
            stat = self._stats.setdefault(provider, _ProviderStats())
            stat.requests += 1
            stat.failures += 1
            stat.total_latency_ms += max(0, int(latency_ms))
            stat.last_error = error[:300]

    def snapshot(self) -> dict[str, dict[str, Any]]:
        with self._lock:
            out: dict[str, dict[str, Any]] = {}
            for provider, stat in self._stats.items():
                avg_ms = round(stat.total_latency_ms / stat.requests, 1) if stat.requests else None
                out[provider] = {
                    "requests": stat.requests,
                    "successes": stat.successes,
                    "failures": stat.failures,
                    "prompt_tokens": stat.prompt_tokens,
                    "completion_tokens": stat.completion_tokens,
                    "total_tokens": stat.total_tokens,
                    "avg_latency_ms": avg_ms,
                    "last_error": stat.last_error,
                    "last_success_at": stat.last_success_at,
                }
            return out

    def reset(self) -> None:
        with self._lock:
            self._stats.clear()


USAGE_TRACKER = UsageTracker()


def _secret_value(secret: Any) -> str:
    if secret is None:
        return ""
    if hasattr(secret, "get_secret_value"):
        return str(secret.get_secret_value() or "").strip()
    return str(secret).strip()


def parse_json_object(text: str) -> dict[str, Any] | None:
    """Parse a JSON object from raw model output, tolerating fenced JSON blocks."""
    raw = (text or "").strip()
    if not raw:
        return None
    if raw.startswith("```"):
        lines = raw.splitlines()
        if lines and lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        raw = "\n".join(lines).strip()
    try:
        parsed = json.loads(raw)
        return parsed if isinstance(parsed, dict) else None
    except json.JSONDecodeError:
        start = raw.find("{")
        end = raw.rfind("}")
        if start != -1 and end > start:
            try:
                parsed = json.loads(raw[start : end + 1])
                return parsed if isinstance(parsed, dict) else None
            except json.JSONDecodeError:
                return None
        return None


class BaseProviderAdapter:
    name: str = "base"

    def __init__(
        self,
        *,
        api_key: str,
        model: str,
        timeout_seconds: float = 25.0,
        max_tokens: int = 1200,
        temperature: float = 0.2,
        max_retries: int = 2,
        transport: httpx.BaseTransport | None = None,
    ) -> None:
        self.api_key = api_key.strip()
        self.model = model.strip()
        self.timeout_seconds = max(2.0, float(timeout_seconds))
        self.max_tokens = max(64, min(8192, int(max_tokens)))
        self.temperature = max(0.0, min(1.5, float(temperature)))
        self.max_retries = max(0, min(4, int(max_retries)))
        self.transport = transport

    def is_configured(self) -> bool:
        return bool(self.api_key and self.model)

    def _client(self, timeout: float | None = None) -> httpx.Client:
        return httpx.Client(
            timeout=httpx.Timeout(timeout or self.timeout_seconds),
            transport=self.transport,
        )

    def _post_with_retries(
        self,
        url: str,
        *,
        headers: dict[str, str],
        payload: dict[str, Any],
        timeout: float | None = None,
    ) -> tuple[dict[str, Any], int, int]:
        attempts = 0
        started = time.perf_counter()
        last_error: LLMProviderError | None = None
        for attempt in range(self.max_retries + 1):
            attempts = attempt + 1
            try:
                with self._client(timeout) as client:
                    response = client.post(url, headers=headers, json=payload)
            except httpx.TimeoutException as exc:
                last_error = LLMProviderError(
                    f"{self.name} request timed out after {timeout or self.timeout_seconds:.1f}s.",
                    code="provider_timeout",
                    retryable=True,
                    provider=self.name,
                )
                if attempt < self.max_retries:
                    time.sleep(min(1.5, 0.25 * (2**attempt)))
                    continue
                raise last_error from exc
            except httpx.HTTPError as exc:
                last_error = LLMProviderError(
                    f"{self.name} network error: {exc}",
                    code="provider_network_error",
                    retryable=True,
                    provider=self.name,
                )
                if attempt < self.max_retries:
                    time.sleep(min(1.5, 0.25 * (2**attempt)))
                    continue
                raise last_error from exc

            if response.status_code in {429, 500, 502, 503, 504}:
                detail = _extract_http_error(response)
                last_error = LLMProviderError(
                    f"{self.name} returned HTTP {response.status_code}: {detail}",
                    code="provider_transient_http",
                    status_code=response.status_code,
                    retryable=True,
                    provider=self.name,
                )
                if attempt < self.max_retries:
                    time.sleep(min(1.5, 0.25 * (2**attempt)))
                    continue
                raise last_error

            if response.status_code >= 400:
                detail = _extract_http_error(response)
                raise LLMProviderError(
                    f"{self.name} rejected the request (HTTP {response.status_code}): {detail}",
                    code="provider_http_error",
                    status_code=response.status_code,
                    retryable=False,
                    provider=self.name,
                )

            try:
                data = response.json()
            except ValueError as exc:
                raise LLMProviderError(
                    f"{self.name} returned non-JSON response.",
                    code="provider_invalid_json",
                    retryable=False,
                    provider=self.name,
                ) from exc

            elapsed_ms = int(round((time.perf_counter() - started) * 1000))
            return data, elapsed_ms, attempts

        raise last_error or LLMProviderError("Provider request failed.", provider=self.name)

    def complete(
        self,
        messages: list[dict[str, Any]],
        *,
        model: str | None = None,
        temperature: float | None = None,
        max_tokens: int | None = None,
        json_mode: bool = False,
        timeout: float | None = None,
    ) -> LLMResponse:
        raise NotImplementedError

    def probe(self) -> dict[str, Any]:
        if not self.is_configured():
            return {"ok": False, "configured": False, "reason": "Provider credentials are not configured."}
        try:
            res = self.complete(
                [{"role": "user", "content": "Reply with the single word OK."}],
                max_tokens=16,
                temperature=0.0,
                timeout=min(10.0, self.timeout_seconds),
            )
            return {
                "ok": True,
                "configured": True,
                "provider": res.provider,
                "model": res.model,
                "latency_ms": res.latency_ms,
                "usage": {
                    "prompt_tokens": res.usage.prompt_tokens,
                    "completion_tokens": res.usage.completion_tokens,
                    "total_tokens": res.usage.total_tokens,
                },
            }
        except LLMProviderError as exc:
            return {
                "ok": False,
                "configured": True,
                "provider": self.name,
                "model": self.model,
                "error_code": exc.code,
                "reason": exc.message,
            }


def _extract_http_error(response: httpx.Response) -> str:
    try:
        payload = response.json()
        err = payload.get("error")
        if isinstance(err, dict):
            return str(err.get("message") or err.get("type") or response.text)[:240]
        if isinstance(err, str):
            return err[:240]
        if "detail" in payload:
            return str(payload["detail"])[:240]
    except ValueError:
        pass
    return (response.text or "empty response")[:240]


class OpenAICompatibleAdapter(BaseProviderAdapter):
    name = "openai"

    def __init__(self, *, base_url: str = "https://api.openai.com/v1", **kwargs: Any) -> None:
        super().__init__(**kwargs)
        self.base_url = base_url.rstrip("/")

    def complete(
        self,
        messages: list[dict[str, Any]],
        *,
        model: str | None = None,
        temperature: float | None = None,
        max_tokens: int | None = None,
        json_mode: bool = False,
        timeout: float | None = None,
    ) -> LLMResponse:
        if not self.is_configured():
            raise LLMProviderError("OpenAI provider is not configured.", code="provider_unconfigured", provider=self.name)

        target_model = (model or self.model).strip()
        payload: dict[str, Any] = {
            "model": target_model,
            "messages": messages,
            "max_tokens": max_tokens or self.max_tokens,
            "temperature": self.temperature if temperature is None else temperature,
        }
        if json_mode:
            payload["response_format"] = {"type": "json_object"}

        headers = {
            "Content-Type": "application/json",
            "Authorization": f"Bearer {self.api_key}",
        }
        started = time.perf_counter()
        try:
            data, elapsed_ms, attempts = self._post_with_retries(
                f"{self.base_url}/chat/completions",
                headers=headers,
                payload=payload,
                timeout=timeout,
            )
            choices = data.get("choices") or []
            message = choices[0].get("message", {}) if choices else {}
            content = message.get("content")
            if not isinstance(content, str) or not content.strip():
                raise LLMProviderError(
                    "OpenAI returned an empty completion.",
                    code="provider_empty_response",
                    provider=self.name,
                )
            usage_raw = data.get("usage") or {}
            usage = LLMUsage(
                prompt_tokens=int(usage_raw.get("prompt_tokens") or 0),
                completion_tokens=int(usage_raw.get("completion_tokens") or 0),
                total_tokens=int(usage_raw.get("total_tokens") or 0),
            )
            USAGE_TRACKER.record_success(self.name, usage, elapsed_ms)
            return LLMResponse(
                provider=self.name,
                model=str(data.get("model") or target_model),
                content=content.strip(),
                usage=usage,
                latency_ms=elapsed_ms,
                finish_reason=choices[0].get("finish_reason") if choices else None,
                request_id=data.get("id"),
                attempts=attempts,
                parsed_json=parse_json_object(content) if json_mode else None,
            )
        except LLMProviderError as exc:
            elapsed_ms = int(round((time.perf_counter() - started) * 1000))
            USAGE_TRACKER.record_failure(self.name, exc.message, elapsed_ms)
            raise


class AnthropicAdapter(BaseProviderAdapter):
    name = "anthropic"

    def complete(
        self,
        messages: list[dict[str, Any]],
        *,
        model: str | None = None,
        temperature: float | None = None,
        max_tokens: int | None = None,
        json_mode: bool = False,
        timeout: float | None = None,
    ) -> LLMResponse:
        if not self.is_configured():
            raise LLMProviderError("Anthropic provider is not configured.", code="provider_unconfigured", provider=self.name)

        target_model = (model or self.model).strip()
        system_parts = [str(m.get("content") or "") for m in messages if m.get("role") == "system"]
        chat_messages = [
            {"role": "assistant" if m.get("role") == "assistant" else "user", "content": str(m.get("content") or "")}
            for m in messages
            if m.get("role") != "system"
        ]
        if json_mode:
            system_parts.append("Return valid JSON only with no markdown fences.")
        payload: dict[str, Any] = {
            "model": target_model,
            "max_tokens": max_tokens or self.max_tokens,
            "temperature": self.temperature if temperature is None else temperature,
            "messages": chat_messages or [{"role": "user", "content": "Respond."}],
        }
        if system_parts:
            payload["system"] = "\n\n".join(part for part in system_parts if part)

        headers = {
            "Content-Type": "application/json",
            "x-api-key": self.api_key,
            "anthropic-version": "2023-06-01",
        }
        started = time.perf_counter()
        try:
            data, elapsed_ms, attempts = self._post_with_retries(
                "https://api.anthropic.com/v1/messages",
                headers=headers,
                payload=payload,
                timeout=timeout,
            )
            blocks = data.get("content") or []
            text = "\n".join(str(b.get("text") or "") for b in blocks if b.get("type") == "text").strip()
            if not text:
                raise LLMProviderError("Anthropic returned an empty completion.", code="provider_empty_response", provider=self.name)
            usage_raw = data.get("usage") or {}
            pt = int(usage_raw.get("input_tokens") or 0)
            ct = int(usage_raw.get("output_tokens") or 0)
            usage = LLMUsage(prompt_tokens=pt, completion_tokens=ct, total_tokens=pt + ct)
            USAGE_TRACKER.record_success(self.name, usage, elapsed_ms)
            return LLMResponse(
                provider=self.name,
                model=str(data.get("model") or target_model),
                content=text,
                usage=usage,
                latency_ms=elapsed_ms,
                finish_reason=data.get("stop_reason"),
                request_id=data.get("id"),
                attempts=attempts,
                parsed_json=parse_json_object(text) if json_mode else None,
            )
        except LLMProviderError as exc:
            elapsed_ms = int(round((time.perf_counter() - started) * 1000))
            USAGE_TRACKER.record_failure(self.name, exc.message, elapsed_ms)
            raise


class GeminiAdapter(BaseProviderAdapter):
    name = "gemini"

    def complete(
        self,
        messages: list[dict[str, Any]],
        *,
        model: str | None = None,
        temperature: float | None = None,
        max_tokens: int | None = None,
        json_mode: bool = False,
        timeout: float | None = None,
    ) -> LLMResponse:
        if not self.is_configured():
            raise LLMProviderError("Gemini provider is not configured.", code="provider_unconfigured", provider=self.name)

        target_model = (model or self.model).strip()
        system_parts = [str(m.get("content") or "") for m in messages if m.get("role") == "system"]
        contents = [
            {
                "role": "model" if m.get("role") == "assistant" else "user",
                "parts": [{"text": str(m.get("content") or "")}],
            }
            for m in messages
            if m.get("role") != "system"
        ]
        gen_config: dict[str, Any] = {
            "maxOutputTokens": max_tokens or self.max_tokens,
            "temperature": self.temperature if temperature is None else temperature,
        }
        if json_mode:
            gen_config["responseMimeType"] = "application/json"

        payload: dict[str, Any] = {
            "contents": contents or [{"role": "user", "parts": [{"text": "Respond."}]}],
            "generationConfig": gen_config,
        }
        if system_parts:
            payload["systemInstruction"] = {"parts": [{"text": "\n\n".join(system_parts)}]}

        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{target_model}:generateContent?key={self.api_key}"
        )
        started = time.perf_counter()
        try:
            data, elapsed_ms, attempts = self._post_with_retries(
                url,
                headers={"Content-Type": "application/json"},
                payload=payload,
                timeout=timeout,
            )
            candidates = data.get("candidates") or []
            parts = ((candidates[0].get("content") or {}).get("parts") or []) if candidates else []
            text = "\n".join(str(p.get("text") or "") for p in parts).strip()
            if not text:
                raise LLMProviderError("Gemini returned an empty completion.", code="provider_empty_response", provider=self.name)
            meta = data.get("usageMetadata") or {}
            pt = int(meta.get("promptTokenCount") or 0)
            ct = int(meta.get("candidatesTokenCount") or 0)
            tt = int(meta.get("totalTokenCount") or (pt + ct))
            usage = LLMUsage(prompt_tokens=pt, completion_tokens=ct, total_tokens=tt)
            USAGE_TRACKER.record_success(self.name, usage, elapsed_ms)
            return LLMResponse(
                provider=self.name,
                model=target_model,
                content=text,
                usage=usage,
                latency_ms=elapsed_ms,
                finish_reason=candidates[0].get("finishReason") if candidates else None,
                attempts=attempts,
                parsed_json=parse_json_object(text) if json_mode else None,
            )
        except LLMProviderError as exc:
            elapsed_ms = int(round((time.perf_counter() - started) * 1000))
            USAGE_TRACKER.record_failure(self.name, exc.message, elapsed_ms)
            raise


def build_adapters(
    config: Settings | None = None,
    *,
    transport: httpx.BaseTransport | None = None,
) -> dict[str, BaseProviderAdapter]:
    cfg = config or settings
    common = dict(
        timeout_seconds=cfg.LLM_TIMEOUT_SECONDS,
        max_tokens=cfg.LLM_MAX_TOKENS,
        temperature=cfg.LLM_TEMPERATURE,
        max_retries=cfg.LLM_MAX_RETRIES,
        transport=transport,
    )
    return {
        "openai": OpenAICompatibleAdapter(
            api_key=_secret_value(cfg.OPENAI_API_KEY),
            base_url=cfg.OPENAI_BASE_URL,
            model=cfg.OPENAI_MODEL,
            **common,
        ),
        "anthropic": AnthropicAdapter(
            api_key=_secret_value(cfg.ANTHROPIC_API_KEY),
            model=cfg.ANTHROPIC_MODEL,
            **common,
        ),
        "gemini": GeminiAdapter(
            api_key=_secret_value(cfg.GEMINI_API_KEY),
            model=cfg.GEMINI_MODEL,
            **common,
        ),
    }


def resolve_provider(
    config: Settings | None = None,
    *,
    preferred: str | None = None,
    transport: httpx.BaseTransport | None = None,
) -> BaseProviderAdapter | None:
    cfg = config or settings
    mode = (preferred or cfg.LLM_PROVIDER or "auto").lower().strip()
    if mode == "disabled":
        return None
    adapters = build_adapters(cfg, transport=transport)
    if mode in adapters:
        adapter = adapters[mode]
        return adapter if adapter.is_configured() else None
    for candidate in ("openai", "anthropic", "gemini"):
        if adapters[candidate].is_configured():
            return adapters[candidate]
    return None


def provider_health_report(
    config: Settings | None = None,
    *,
    probe: bool = False,
    transport: httpx.BaseTransport | None = None,
) -> dict[str, Any]:
    cfg = config or settings
    adapters = build_adapters(cfg, transport=transport)
    active = resolve_provider(cfg, transport=transport)
    providers = {
        name: {
            "configured": adapter.is_configured(),
            "model": adapter.model if adapter.is_configured() else None,
        }
        for name, adapter in adapters.items()
    }
    report: dict[str, Any] = {
        "llm_mode": cfg.LLM_PROVIDER,
        "configured": active is not None,
        "active_provider": active.name if active else None,
        "active_model": active.model if active else None,
        "timeout_seconds": cfg.LLM_TIMEOUT_SECONDS,
        "max_tokens": cfg.LLM_MAX_TOKENS,
        "providers": providers,
        "usage": USAGE_TRACKER.snapshot(),
    }
    if probe:
        report["live_probe"] = active.probe() if active else {
            "ok": False,
            "configured": False,
            "reason": "No server-side LLM provider is configured.",
        }
    return report
