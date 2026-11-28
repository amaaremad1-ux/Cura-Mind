"""
Streamlit dashboard for non-invasive liver cirrhosis detection (AR / EN).

Run from the project root, with the API already listening on port 8000:

    streamlit run frontend/app.py

The dashboard is a thin client: it collects the eight clinical inputs, POSTs
them to the FastAPI service, and renders what comes back. It performs no
inference of its own. FIB-4 and APRI are shown alongside the model output —
they are computed by the API from published formulae, not learned.
"""

from __future__ import annotations

import requests
import streamlit as st

# --------------------------------------------------------------------------- #
# Configuration
# --------------------------------------------------------------------------- #

DEFAULT_API = "http://127.0.0.1:8000"
TIMEOUT_SECONDS = 10

LANGS = {"English": "en", "العربية": "ar"}

# --------------------------------------------------------------------------- #
# Bilingual strings
# --------------------------------------------------------------------------- #

STRINGS: dict[str, dict[str, str]] = {
    "en": {
        "title": "Non-invasive Liver Cirrhosis Detection",
        "subtitle": "Eight routine laboratory and demographic variables, one random-forest probability.",
        "sidebar_api": "API server",
        "sidebar_api_url": "Base URL",
        "sidebar_lang": "Language / اللغة",
        "sidebar_status": "Connection",
        "status_ok": "Online — model loaded",
        "status_degraded": "Reachable but the model is not loaded",
        "status_down": "Offline — start the FastAPI server first",
        "sidebar_metrics": "Held-out model metrics",
        "sidebar_presets": "Demo presets",
        "preset_compensated": "Well-compensated cirrhosis",
        "preset_decompensated": "Decompensated cirrhosis",
        "preset_healthy": "Healthy control",
        "preset_nafld": "NAFLD, no cirrhosis",
        "section_demographics": "Demographics",
        "section_labs": "Liver biochemistry and synthetic function",
        "section_counts": "Haematology and coagulation",
        "age": "Age",
        "age_help": "Years. Cumulative exposure drives fibrosis progression.",
        "gender": "Sex at birth",
        "gender_help": "Male predominance in alcohol-related and viral cirrhosis.",
        "male": "Male",
        "female": "Female",
        "bilirubin": "Total bilirubin",
        "bilirubin_help": "mg/dL. Reference 0.1 - 1.2. Rises with impaired conjugation and excretion.",
        "albumin": "Serum albumin",
        "albumin_help": "g/dL. Reference 3.5 - 5.0. Falls as hepatic synthetic capacity is lost.",
        "ast": "AST",
        "ast_help": "U/L. Reference 10 - 40. Overtakes ALT as fibrosis advances (De Ritis ratio > 1).",
        "alt": "ALT",
        "alt_help": "U/L. Reference 7 - 56.",
        "platelets": "Platelet count",
        "platelets_help": "x10^9/L. Reference 150 - 400. Falls from splenic sequestration in portal hypertension.",
        "inr": "INR",
        "inr_help": "Ratio. Reference 0.8 - 1.2. Rises as clotting-factor synthesis fails; factor VII falls first.",
        "submit": "Predict cirrhosis risk",
        "result_title": "Result",
        "prob": "Model probability of cirrhosis",
        "risk": "Risk status",
        "high": "High Risk",
        "low": "Low Risk",
        "threshold": "Decision threshold",
        "indices_title": "Guideline indices from the same inputs",
        "indices_note": "FIB-4 and APRI are transparent formulae a clinician can reproduce by hand. They are computed, not predicted.",
        "fib4": "FIB-4",
        "apri": "APRI",
        "echo_title": "Values sent to the model",
        "model_version": "Model version",
        "disclaimer_title": "Research prototype — not a diagnosis",
        "disclaimer": (
            "The model behind this dashboard was trained entirely on **simulated** data generated "
            "from textbook hepatic physiology. No real patient contributed to it. It is not "
            "validated on any real cohort and has no regulatory status. The probability shown is a "
            "demonstration of an end-to-end machine-learning pipeline — it is **not** a diagnosis, "
            "not a screening result, and must not inform a clinical decision. Real non-invasive "
            "fibrosis assessment uses validated instruments interpreted by a clinician."
        ),
        "err_title": "Could not reach the model service",
        "err_down": "The API did not respond. Start it in a separate terminal with:",
        "err_http": "The API returned an error.",
        "deritis": "AST / ALT ratio (De Ritis)",
        "deritis_note": "A ratio above 1.0 in the absence of alcohol or Wilson disease supports advanced fibrosis; below 1.0 is more typical of simple steatosis or chronic viral hepatitis.",
    },
    "ar": {
        "title": "الكشف غير التدخلي عن تليف الكبد",
        "subtitle": "ثمانية متغيرات مخبرية وديموغرافية روتينية، واحتمال واحد من غابة عشوائية.",
        "sidebar_api": "خادم الواجهة البرمجية",
        "sidebar_api_url": "العنوان الأساسي",
        "sidebar_lang": "اللغة / Language",
        "sidebar_status": "حالة الاتصال",
        "status_ok": "متصل — تم تحميل النموذج",
        "status_degraded": "يمكن الوصول إليه لكن النموذج غير محمّل",
        "status_down": "غير متصل — شغّل خادم FastAPI أولاً",
        "sidebar_metrics": "مقاييس النموذج على بيانات الاختبار",
        "sidebar_presets": "نماذج جاهزة للعرض",
        "preset_compensated": "تليف كبدي مُعوَّض",
        "preset_decompensated": "تليف كبدي غير مُعوَّض",
        "preset_healthy": "شخص سليم",
        "preset_nafld": "كبد دهني غير كحولي بدون تليف",
        "section_demographics": "البيانات الديموغرافية",
        "section_labs": "كيمياء الكبد ووظيفة التصنيع",
        "section_counts": "صورة الدم والتخثر",
        "age": "العمر",
        "age_help": "بالسنوات. يزيد التعرض المتراكم من تقدم التليف.",
        "gender": "الجنس عند الميلاد",
        "gender_help": "غلبة الذكور في التليف الكبدي الكحولي والفيروسي.",
        "male": "ذكر",
        "female": "أنثى",
        "bilirubin": "البيليروبين الكلي",
        "bilirubin_help": "ملغم/ديسيلتر. المرجعي 0.1 - 1.2. يرتفع مع ضعف الاقتران والإطراح.",
        "albumin": "الألبومين في الدم",
        "albumin_help": "غم/ديسيلتر. المرجعي 3.5 - 5.0. ينخفض مع فقدان قدرة الكبد على التصنيع.",
        "ast": "إنزيم AST",
        "ast_help": "وحدة/لتر. المرجعي 10 - 40. يتجاوز ALT مع تقدم التليف (نسبة De Ritis أكبر من 1).",
        "alt": "إنزيم ALT",
        "alt_help": "وحدة/لتر. المرجعي 7 - 56.",
        "platelets": "عدد الصفائح الدموية",
        "platelets_help": "×10⁹/لتر. المرجعي 150 - 400. ينخفض بسبب احتجازها في الطحال نتيجة فرط ضغط الوريد البابي.",
        "inr": "النسبة المعيارية الدولية INR",
        "inr_help": "نسبة. المرجعي 0.8 - 1.2. ترتفع مع فشل تصنيع عوامل التخثر؛ العامل السابع ينخفض أولاً.",
        "submit": "احسب خطر التليف الكبدي",
        "result_title": "النتيجة",
        "prob": "احتمال النموذج لوجود تليف كبدي",
        "risk": "حالة الخطر",
        "high": "خطر مرتفع",
        "low": "خطر منخفض",
        "threshold": "عتبة القرار",
        "indices_title": "المؤشرات الإرشادية من نفس المدخلات",
        "indices_note": "‏FIB-4 و APRI معادلات شفافة يستطيع الطبيب إعادة حسابها يدويًا. هي محسوبة وليست متنبَّأ بها.",
        "fib4": "‏FIB-4",
        "apri": "‏APRI",
        "echo_title": "القيم المرسلة إلى النموذج",
        "model_version": "إصدار النموذج",
        "disclaimer_title": "نموذج بحثي أولي — ليس تشخيصًا",
        "disclaimer": (
            "تم تدريب النموذج وراء هذه الواجهة بالكامل على بيانات **محاكاة** مولّدة من فسيولوجيا "
            "الكبد الموجودة في الكتب المرجعية. لم يساهم فيه أي مريض حقيقي. وهو غير مُتحقَّق منه على "
            "أي مجموعة حقيقية وليس له أي وضع تنظيمي. الاحتمال المعروض هو عرض توضيحي لمسار تعلّم آلي "
            "متكامل — وهو **ليس** تشخيصًا ولا نتيجة فحص مسحي، ويجب ألّا يُستخدم في أي قرار سريري. "
            "التقييم الحقيقي غير التدخلي للتليف يعتمد على أدوات مُتحقَّق منها يفسّرها طبيب مرخّص."
        ),
        "err_title": "تعذّر الوصول إلى خدمة النموذج",
        "err_down": "لم يستجب الخادم. شغّله في نافذة طرفية منفصلة بالأمر:",
        "err_http": "أعاد الخادم خطأً.",
        "deritis": "نسبة AST إلى ALT ‏(De Ritis)",
        "deritis_note": "نسبة أعلى من 1.0 في غياب الكحول أو داء ويلسون تدعم وجود تليف متقدم؛ وأقل من 1.0 أكثر شيوعًا في التنسّخ الدهني البسيط أو التهاب الكبد الفيروسي المزمن.",
    },
}

#: Demo patients. Values are synthetic and clinically plausible.
PRESETS: dict[str, dict[str, float | str]] = {
    "compensated": {"age": 61, "gender": "male", "bilirubin": 1.4, "albumin": 3.6, "ast": 58, "alt": 41, "platelets": 132, "inr": 1.15},
    "decompensated": {"age": 58, "gender": "female", "bilirubin": 4.8, "albumin": 2.6, "ast": 132, "alt": 68, "platelets": 62, "inr": 1.72},
    "healthy": {"age": 34, "gender": "female", "bilirubin": 0.7, "albumin": 4.4, "ast": 24, "alt": 21, "platelets": 268, "inr": 1.0},
    "nafld": {"age": 47, "gender": "male", "bilirubin": 0.9, "albumin": 4.1, "ast": 64, "alt": 88, "platelets": 186, "inr": 1.05},
}


# --------------------------------------------------------------------------- #
# Helpers
# --------------------------------------------------------------------------- #

def t(key: str) -> str:
    """Look up a string in the active language, falling back to English."""
    lang = st.session_state.get("lang", "en")
    return STRINGS.get(lang, STRINGS["en"]).get(key, STRINGS["en"].get(key, key))


def rtl_wrap(html: str) -> str:
    """Wrap HTML in a directional container so Arabic lays out right-to-left."""
    direction = "rtl" if st.session_state.get("lang", "en") == "ar" else "ltr"
    return f'<div dir="{direction}" style="text-align:{ "right" if direction == "rtl" else "left" };">{html}</div>'


def check_health(base_url: str) -> dict | None:
    """Probe GET /health. Returns the payload, or None when unreachable."""
    try:
        resp = requests.get(f"{base_url.rstrip('/')}/health", timeout=TIMEOUT_SECONDS)
        resp.raise_for_status()
        return resp.json()
    except (requests.ConnectionError, requests.Timeout):
        return None
    except requests.RequestException:
        return None


def call_predict(base_url: str, payload: dict) -> tuple[dict | None, str | None]:
    """POST /predict. Returns (body, error_message)."""
    try:
        resp = requests.post(
            f"{base_url.rstrip('/')}/predict",
            json=payload,
            timeout=TIMEOUT_SECONDS,
        )
    except (requests.ConnectionError, requests.Timeout):
        return None, "connection"
    except requests.RequestException as exc:
        return None, str(exc)

    if resp.status_code == 422:
        try:
            detail = resp.json().get("detail", resp.text)
        except ValueError:
            detail = resp.text
        return None, f"HTTP 422 — {detail}"
    if resp.status_code >= 400:
        return None, f"HTTP {resp.status_code} — {resp.text[:400]}"
    try:
        return resp.json(), None
    except ValueError:
        return None, "The server returned a body that is not valid JSON."


def risk_badge(percent: float, status: str, lang: str) -> str:
    """HTML risk badge. Colour encodes the band; text is the localised status."""
    high = status == "High Risk"
    bg = "#7f1d1d" if high else "#064e3b"
    border = "#ef4444" if high else "#10b981"
    text = "#fecaca" if high else "#a7f3d0"
    label = t("high") if high else t("low")
    size = "1.35rem" if lang == "ar" else "1.25rem"
    return (
        f'<div style="display:inline-flex;align-items:center;gap:14px;padding:16px 26px;'
        f'border-radius:16px;background:{bg};border:1px solid {border};">'
        f'<span style="width:14px;height:14px;border-radius:50%;background:{border};'
        f'box-shadow:0 0 12px {border};"></span>'
        f'<span style="font-size:{size};font-weight:700;color:{text};letter-spacing:.02em;">{label}</span>'
        f'<span style="font-size:1.05rem;color:{text};opacity:.85;">{percent:.1f}%</span>'
        f"</div>"
    )


def de_ritis(ast: float, alt: float) -> float:
    """AST/ALT ratio. Above ~1.0 supports advanced fibrosis."""
    return ast / alt if alt else float("nan")


# --------------------------------------------------------------------------- #
# Page
# --------------------------------------------------------------------------- #

st.set_page_config(
    page_title="Liver Cirrhosis Detection · كشف تليف الكبد",
    page_icon="🫀",
    layout="wide",
    initial_sidebar_state="expanded",
)

st.markdown(
    """
    <style>
    .block-container { padding-top: 1.6rem; max-width: 1200px; }
    div[data-testid="stMetric"] {
        background: rgba(148, 163, 184, .08);
        border: 1px solid rgba(148, 163, 184, .22);
        border-radius: 14px; padding: 14px 18px;
    }
    .stAlert { border-radius: 14px; }
    </style>
    """,
    unsafe_allow_html=True,
)

# -- sidebar --------------------------------------------------------------- #
with st.sidebar:
    lang_label = st.selectbox(t("sidebar_lang") or "Language", list(LANGS.keys()), index=0)
    st.session_state["lang"] = LANGS[lang_label]
    lang = st.session_state["lang"]

    st.divider()
    st.subheader(t("sidebar_api"))
    base_url = st.text_input(t("sidebar_api_url"), value=DEFAULT_API)

    health = check_health(base_url)
    if health is None:
        st.error(t("status_down"))
    elif health.get("status") == "ok":
        st.success(t("status_ok"))
        st.caption(f"{t('model_version')}: {health.get('model_version', '?')}")
    else:
        st.warning(t("status_degraded"))

    if health and health.get("holdout_metrics"):
        st.divider()
        st.subheader(t("sidebar_metrics"))
        m = health["holdout_metrics"]
        st.metric("ROC AUC", m.get("roc_auc", "—"))
        st.metric("Sensitivity", m.get("recall_sensitivity", "—"))
        st.metric("Specificity", m.get("specificity", "—"))
        st.metric("Precision", m.get("precision", "—"))
        st.metric("Brier score", m.get("brier_score", "—"))

    st.divider()
    st.subheader(t("sidebar_presets"))
    preset_key = st.selectbox(
        "Preset",
        options=list(PRESETS.keys()),
        format_func=lambda k: t(f"preset_{k}"),
        index=1,
        label_visibility="collapsed",
    )
    if st.button("Load preset / تحميل النموذج", use_container_width=True):
        st.session_state["preset"] = preset_key
        st.rerun()

# -- header ---------------------------------------------------------------- #
if lang == "ar":
    st.markdown(rtl_wrap(f'<h1 style="margin-bottom:.2rem;">{t("title")}</h1>'), unsafe_allow_html=True)
    st.markdown(rtl_wrap(f'<p style="opacity:.75;margin-top:0;">{t("subtitle")}</p>'), unsafe_allow_html=True)
else:
    st.title(t("title"))
    st.caption(t("subtitle"))

st.info(t("disclaimer"), icon="⚕️")

# -- inputs ---------------------------------------------------------------- #
preset = PRESETS.get(st.session_state.get("preset", "decompensated"), PRESETS["decompensated"])

left, right = st.columns(2)

with left:
    st.subheader(t("section_demographics"))
    age = st.number_input(t("age"), min_value=1, max_value=120, value=int(preset["age"]), step=1, help=t("age_help"))
    gender_label = st.radio(
        t("gender"),
        options=[t("male"), t("female")],
        index=0 if preset["gender"] == "male" else 1,
        horizontal=True,
        help=t("gender_help"),
    )

    st.subheader(t("section_counts"))
    platelets = st.number_input(t("platelets"), min_value=1.0, max_value=1500.0, value=float(preset["platelets"]), step=1.0, format="%.0f", help=t("platelets_help"))
    inr = st.number_input(t("inr"), min_value=0.5, max_value=15.0, value=float(preset["inr"]), step=0.01, format="%.2f", help=t("inr_help"))

with right:
    st.subheader(t("section_labs"))
    bilirubin = st.number_input(t("bilirubin"), min_value=0.05, max_value=60.0, value=float(preset["bilirubin"]), step=0.1, format="%.2f", help=t("bilirubin_help"))
    albumin = st.number_input(t("albumin"), min_value=0.5, max_value=7.0, value=float(preset["albumin"]), step=0.1, format="%.2f", help=t("albumin_help"))
    ast = st.number_input(t("ast"), min_value=1.0, max_value=5000.0, value=float(preset["ast"]), step=1.0, format="%.0f", help=t("ast_help"))
    alt = st.number_input(t("alt"), min_value=1.0, max_value=5000.0, value=float(preset["alt"]), step=1.0, format="%.0f", help=t("alt_help"))

st.divider()
submitted = st.button(t("submit"), type="primary", use_container_width=True)

# -- inference ------------------------------------------------------------- #
if submitted:
    payload = {
        "age": float(age),
        "gender": "male" if gender_label == t("male") else "female",
        "bilirubin": float(bilirubin),
        "albumin": float(albumin),
        "ast": float(ast),
        "alt": float(alt),
        "platelets": float(platelets),
        "inr": float(inr),
    }
    body, error = call_predict(base_url, payload)
    if error == "connection":
        st.error(t("err_title"))
        st.code("uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload", language="bash")
        st.caption(t("err_down"))
    elif error:
        st.error(t("err_title"))
        st.code(str(error))
    else:
        st.session_state["result"] = body
        st.session_state["sent"] = payload

# -- results --------------------------------------------------------------- #
result = st.session_state.get("result")
sent = st.session_state.get("sent")

if result:
    st.subheader(t("result_title"))
    percent = float(result["probability_percent"])
    status = result["risk_status"]

    st.markdown(rtl_wrap(risk_badge(percent, status, lang)), unsafe_allow_html=True)

    c1, c2, c3 = st.columns(3)
    c1.metric(
        t("prob"),
        f"{percent:.1f}%",
        delta=None,
        help=result.get("warning", ""),
    )
    c2.metric(t("risk"), t("high") if status == "High Risk" else t("low"))
    c3.metric(t("threshold"), f"{float(result.get('threshold', 0.5)):.2f}")

    st.progress(min(max(percent / 100.0, 0.0), 1.0))
    st.caption(f"{t('model_version')}: {result.get('model_version', '?')}")

    indices = result.get("guideline_indices") or {}
    if indices:
        st.divider()
        st.subheader(t("indices_title"))
        st.caption(t("indices_note"))
        g1, g2, g3 = st.columns(3)
        g1.metric(t("fib4"), indices.get("FIB4", "—"))
        g1.caption(indices.get("FIB4_interpretation", ""))
        g2.metric(t("apri"), indices.get("APRI", "—"))
        g2.caption(indices.get("APRI_interpretation", ""))
        if sent:
            ratio = de_ritis(sent["ast"], sent["alt"])
            g3.metric(t("deritis"), f"{ratio:.2f}" if ratio == ratio else "—")
            g3.caption(t("deritis_note"))

    st.divider()
    st.subheader(t("echo_title"))
    echoed = result.get("features_received", {})
    if echoed:
        st.json(echoed, expanded=False)

    st.warning(result.get("warning", ""), icon="⚠️")
else:
    st.caption(t("submit") + " →")

st.divider()
st.markdown(
    rtl_wrap(
        f'<p style="opacity:.6;font-size:.82rem;line-height:1.6;">'
        f'<strong>{t("disclaimer_title")}.</strong> {t("disclaimer").replace("**", "")}'
        f"</p>"
    ),
    unsafe_allow_html=True,
)
