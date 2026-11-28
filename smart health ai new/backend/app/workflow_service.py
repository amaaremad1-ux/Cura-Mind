"""Reusable workflow templates and lifecycle rules."""

WORKFLOW_TEMPLATES = (
    {
        "id": "research-evidence-review",
        "version": "1",
        "title": "Research evidence review",
        "description": "Review provenance, claim support, and limitations without producing a clinical decision.",
        "workflow_type": "research",
        "allowed_roles": ["researcher", "clinician", "admin", "site_admin"],
        "tasks": (
            {
                "title": "Review evidence provenance",
                "description": "Check the linked source records, retrieval details, and provenance.",
                "task_type": "research",
            },
            {
                "title": "Review claim support and limitations",
                "description": "Record whether linked claims are supported, contradicted, or unresolved.",
                "task_type": "research",
            },
        ),
    },
    {
        "id": "document-extraction-review",
        "version": "1",
        "title": "Document extraction review",
        "description": "Human review of extracted values and source provenance; no value is imported or verified by this workflow.",
        "workflow_type": "clinical_review",
        "allowed_roles": ["clinician", "admin", "site_admin"],
        "tasks": (
            {
                "title": "Review extracted fields against the source",
                "description": "Check document sections, dates, units, and ambiguous or conflicting values.",
                "task_type": "clinical_review",
            },
            {
                "title": "Record a review decision",
                "description": "Approve or return the extraction for correction in its owning workspace.",
                "task_type": "clinical_review",
            },
        ),
    },
    {
        "id": "clinical-review-request",
        "version": "1",
        "title": "Human clinical review",
        "description": "Route supplied information for human review. This workflow does not diagnose, prescribe, or execute care.",
        "workflow_type": "clinical_review",
        "allowed_roles": ["clinician", "admin", "site_admin"],
        "tasks": (
            {
                "title": "Review linked information",
                "description": "Review only the authorized source material and document a human decision.",
                "task_type": "clinical_review",
            },
        ),
    },
    {
        "id": "administrative-approval",
        "version": "1",
        "title": "Administrative approval",
        "description": "Track an administrative review without authorizing model use or clinical actions.",
        "workflow_type": "administrative",
        "allowed_roles": ["admin", "site_admin"],
        "tasks": (
            {
                "title": "Review administrative request",
                "description": "Check the request and record an administrative approval or return decision.",
                "task_type": "administrative",
            },
        ),
    },
)

PRIORITIES = frozenset({"low", "normal", "high", "urgent"})
WORKFLOW_STATUSES = frozenset({"active", "in_review", "completed", "cancelled"})
TASK_STATUSES = frozenset(
    {"open", "in_progress", "blocked", "submitted", "approved", "rejected", "cancelled"}
)
TASK_TRANSITIONS = {
    "open": frozenset({"in_progress", "blocked", "cancelled"}),
    "in_progress": frozenset({"submitted", "blocked", "cancelled"}),
    "blocked": frozenset({"in_progress", "cancelled"}),
    "submitted": frozenset({"approved", "rejected"}),
    "rejected": frozenset({"in_progress", "cancelled"}),
    "approved": frozenset(),
    "cancelled": frozenset(),
}


def normalize_role(role):
    return role.value if hasattr(role, "value") else str(role or "")


def get_template(template_id):
    return next((item for item in WORKFLOW_TEMPLATES if item["id"] == template_id), None)


def template_available_to_role(template, role):
    return normalize_role(role) in template["allowed_roles"]


def can_transition_task(task_type, current_status, next_status, role):
    if next_status not in TASK_TRANSITIONS.get(current_status, frozenset()):
        return False
    normalized_role = normalize_role(role)
    if next_status in {"approved", "rejected"}:
        if task_type == "clinical_review":
            return normalized_role in {"clinician", "admin", "site_admin"}
        if task_type == "administrative":
            return normalized_role in {"admin", "site_admin"}
    return normalized_role in {
        "researcher",
        "clinician",
        "admin",
        "site_admin",
    }


def workflow_status_from_tasks(current_status, task_statuses):
    if current_status in {"completed", "cancelled"}:
        return current_status
    statuses = list(task_statuses)
    if statuses and all(status == "approved" for status in statuses):
        return "completed"
    if statuses and all(status in {"submitted", "approved"} for status in statuses):
        return "in_review"
    if any(status in {"open", "in_progress", "blocked", "rejected"} for status in statuses):
        return "active"
    return current_status
