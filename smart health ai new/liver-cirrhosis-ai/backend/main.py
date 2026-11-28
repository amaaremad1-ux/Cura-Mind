"""
FastAPI backend for non-invasive liver cirrhosis detection.

Loads the RandomForest pipeline trained by `model/train_model.py` and exposes it
over HTTP. Run from the project root:

    uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload

Interactive schema: http://127.0.0.1:8000/docs

The trained model was fitted on SIMULATED data. Every response carries that
warning so no downstream consumer can accidentally present the probability as a
validated clinical result.
"""

from __future__ import annotations

import json
import logging
import math
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any, Literal

import joblib
import numpy as np
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, field_validator

# --------------------------------------------------------------------------- #
# Paths
# --------------------------------------------------------------------------- #

PROJECT_ROOT = Path(__file__).resolve().parents[1]
MODEL_PATH = PROJECT_ROOT / "model" / "model.pkl"
CARD_PATH = PROJECT_ROOT / "model" / "model_card.json"

#: Must match FEATURES in model/train_model.py exactly, in this order.
FEATURES = ["Age", "Gender", "Bilirubin", "Albumin", "AST", "ALT", "Platelets", "INR"]

#: Physiologically possible bounds. Anything outside these is a data-entry error,
#: not a patient — reject it rather than extrapolate silently.
BOUNDS = {
    "Age": (1, 120),
    "Bilirubin": (0.05, 60.0),
    "Albumin": (0.5, 7.0),
    "AST": (1.0, 5000.0),
    "ALT": (1.0, 5000.0),
    "Platelets": (1.0, 1500.0),
    "INR": (0.5, 15.0),
}

DEFAULT_THRESHOLD = 0.50

SIMULATION_WARNING = (
    "This model was trained entirely on SIMULATED data generated from textbook "
    "hepatic physiology. It is not validated on any real cohort, has no "
    "regulatory status, and is not a medical device. The returned probability "
    "is a pipeline demonstration and must not be used for a clinical decision."
)

logger = logging.getLogger("cirrhosis.api")
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")


# --------------------------------------------------------------------------- #
# Model container
# --------------------------------------------------------------------------- #

class ModelState:
    """Holds the loaded artefacts so the request path never touches the disk."""

    def __init__(self) -> None:
        self.model: Any = None
        self.card: dict[str, Any] = {}
        self.threshold: float = DEFAULT_THRESHOLD
        self.ready: bool = False

    def load(self) -> None:
        if not MODEL_PATH.exists():
            raise RuntimeError(
                f"Model artefact not found at {MODEL_PATH}. "
                "Run `python model/train_model.py` from the project root first."
            )
        self.model = joblib.load(MODEL_PATH)
        if CARD_PATH.exists():
            try:
                self.card = json.loads(CARD_PATH.read_text(encoding="utf-8"))
            except json.JSONDecodeError:
                logger.warning("model_card.json present but unparseable; continuing without it")
                self.card = {}
        self.threshold = float(self.card.get("decision_threshold", DEFAULT_THRESHOLD))
        self.ready = True
        logger.info(
            "Model loaded: %s (version %s)",
            MODEL_PATH.name,
            self.card.get("version", "unknown"),
        )


STATE = ModelState()


@asynccontextmanager
async def lifespan(app: FastAPI):
    STATE.load()
    yield
    STATE.model = None
    STATE.ready = False


# --------------------------------------------------------------------------- #
# App
# --------------------------------------------------------------------------- #

app = FastAPI(
    title="Non-invasive Liver Cirrhosis Detection API",
    description=(
        "Random-forest probability of liver cirrhosis from eight routine "
        "laboratory and demographic variables.\n\n"
        f"**{SIMULATION_WARNING}**"
    ),
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


# --------------------------------------------------------------------------- #
# Schemas
# --------------------------------------------------------------------------- #

class PatientInput(BaseModel):
    """One patient's routine bloods and demographics.

    `gender` accepts the words "male"/"female" (case-insensitive) as well as the
    numeric encoding 1/0, so the dashboard and a raw curl call both work.
    """

    age: float = Field(..., gt=0, le=120, description="Age in years", examples=[58])
    gender: Literal["male", "female", "m", "f", 0, 1] = Field(
        ..., description="Sex at birth; male = 1, female = 0", examples=["female"]
    )
    bilirubin: float = Field(..., gt=0, le=60, description="Total bilirubin, mg/dL", examples=[2.6])
    albumin: float = Field(..., gt=0, le=7, description="Serum albumin, g/dL", examples=[3.0])
    ast: float = Field(..., gt=0, le=5000, description="Aspartate aminotransferase, U/L", examples=[78])
    alt: float = Field(..., gt=0, le=5000, description="Alanine aminotransferase, U/L", examples=[42])
    platelets: float = Field(..., gt=0, le=1500, description="Platelet count, x10^9/L", examples=[95])
    inr: float = Field(..., gt=0, le=15, description="International normalised ratio", examples=[1.6])

    model_config = {"populate_by_name": True}

    @field_validator("gender", mode="before")
    @classmethod
    def _normalise_gender(cls, v: Any) -> float:
        if isinstance(v, (int, float)) and not isinstance(v, bool):
            f = float(v)
            if f not in (0.0, 1.0):
                raise ValueError("gender as a number must be 0 (female) or 1 (male)")
            return f
        if isinstance(v, str):
            s = v.strip().lower()
            if s in ("male", "m", "man", "رجل", "ذكر"):
                return 1.0
            if s in ("female", "f", "woman", "امرأة", "انثى", "أنثى"):
                return 0.0
        raise ValueError("gender must be 'male'/'female' or 1/0")

    @field_validator("bilirubin", "albumin", "ast", "alt", "platelets", "inr", "age")
    @classmethod
    def _finite(cls, v: float) -> float:
        if not math.isfinite(v):
            raise ValueError("value must be finite")
        return v

    def as_feature_row(self) -> list[float]:
        """Return the features in the exact order the model was trained on."""
        return [
            float(self.age),
            float(self.gender),
            float(self.bilirubin),
            float(self.albumin),
            float(self.ast),
            float(self.alt),
            float(self.platelets),
            float(self.inr),
        ]


class PredictionResponse(BaseModel):
    probability: float = Field(..., description="Model probability of cirrhosis, 0-1")
    probability_percent: float = Field(..., description="Same probability as a percentage, 0-100")
    risk_status: Literal["High Risk", "Low Risk"]
    threshold: float = Field(..., description="Decision threshold applied to the probability")
    features_received: dict[str, float]
    model_version: str
    warning: str


class HealthResponse(BaseModel):
    status: Literal["ok", "degraded"]
    model_loaded: bool
    model_path: str
    model_version: str
    features: list[str]
    threshold: float
    holdout_metrics: dict[str, Any]


# --------------------------------------------------------------------------- #
# Helpers
# --------------------------------------------------------------------------- #

def guideline_indices(inp: PatientInput, ast_uln: float = 40.0) -> dict[str, Any]:
    """FIB-4 and APRI — transparent arithmetic the guidelines actually endorse.

    Returned next to the model output so a reader can compare the black-box
    probability against indices a clinician can reproduce by hand.

        FIB-4 = (Age x AST) / (Platelets x sqrt(ALT))
        APRI  = (AST / AST_ULN) / Platelets x 100
    """
    fib4 = (inp.age * inp.ast) / (inp.platelets * math.sqrt(inp.alt))
    apri = (inp.ast / ast_uln) / inp.platelets * 100.0

    if inp.age >= 65:
        fib4_band = "advanced fibrosis unlikely (< 2.0)" if fib4 < 2.0 else "advanced fibrosis possible (>= 2.0)"
    elif fib4 < 1.30:
        fib4_band = "advanced fibrosis unlikely (< 1.30)"
    elif fib4 <= 2.67:
        fib4_band = "indeterminate (1.30 - 2.67)"
    else:
        fib4_band = "advanced fibrosis likely (> 2.67)"

    if apri < 0.5:
        apri_band = "significant fibrosis unlikely (< 0.5)"
    elif apri <= 1.5:
        apri_band = "indeterminate (0.5 - 1.5)"
    elif apri <= 2.0:
        apri_band = "advanced fibrosis suggested (> 1.5)"
    else:
        apri_band = "cirrhosis suggested (> 2.0, WHO 2015)"

    return {
        "FIB4": round(fib4, 3),
        "FIB4_interpretation": fib4_band,
        "APRI": round(apri, 3),
        "APRI_interpretation": apri_band,
        "AST_ULN_used": ast_uln,
        "note": "Computed from the same inputs by published formulae. Not model output.",
    }


# --------------------------------------------------------------------------- #
# Routes
# --------------------------------------------------------------------------- #

@app.get("/health", response_model=HealthResponse, tags=["ops"])
def health() -> HealthResponse:
    """Liveness and model-readiness probe. The dashboard calls this on load."""
    if not STATE.ready:
        return HealthResponse(
            status="degraded",
            model_loaded=False,
            model_path=str(MODEL_PATH),
            model_version="unavailable",
            features=FEATURES,
            threshold=STATE.threshold,
            holdout_metrics={},
        )
    return HealthResponse(
        status="ok",
        model_loaded=True,
        model_path=str(MODEL_PATH),
        model_version=str(STATE.card.get("version", "unknown")),
        features=FEATURES,
        threshold=STATE.threshold,
        holdout_metrics=STATE.card.get("metrics_holdout", {}),
    )


@app.post("/predict", tags=["prediction"])
def predict(inp: PatientInput) -> dict[str, Any]:
    """Score one patient. Returns probability, percentage, risk status and the
    two guideline indices computed from the same inputs."""
    if not STATE.ready or STATE.model is None:
        raise HTTPException(
            status_code=503,
            detail="Model is not loaded. Run `python model/train_model.py` and restart the server.",
        )

    row = np.array([inp.as_feature_row()], dtype=float)
    try:
        proba = float(STATE.model.predict_proba(row)[0, 1])
    except Exception as exc:  # pragma: no cover - defensive
        logger.exception("Inference failed")
        raise HTTPException(status_code=500, detail=f"Inference failed: {exc}") from exc

    if not math.isfinite(proba):
        raise HTTPException(status_code=500, detail="Model returned a non-finite probability")

    high = proba >= STATE.threshold

    return {
        "probability": round(proba, 4),
        "probability_percent": round(proba * 100.0, 2),
        "risk_status": "High Risk" if high else "Low Risk",
        "threshold": STATE.threshold,
        "features_received": {
            name: value for name, value in zip(FEATURES, inp.as_feature_row())
        },
        "guideline_indices": guideline_indices(inp),
        "model_version": str(STATE.card.get("version", "unknown")),
        "warning": SIMULATION_WARNING,
    }


@app.get("/", tags=["ops"])
def root() -> dict[str, Any]:
    return {
        "service": "Non-invasive Liver Cirrhosis Detection API",
        "version": "1.0.0",
        "endpoints": {
            "GET /health": "model readiness and holdout metrics",
            "POST /predict": "score one patient",
            "GET /docs": "interactive OpenAPI schema",
        },
        "features": FEATURES,
        "warning": SIMULATION_WARNING,
    }
