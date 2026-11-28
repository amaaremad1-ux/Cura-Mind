# OMNI Architecture

OMNI remains a deterministic, auditable orchestrator for registered workspace tools.

## Turn Flow

1. Normalize and cap current conversation history.
2. Resolve only a relevant immediate follow-up.
3. Classify the current request source independently.
4. Detect intent and plan registered tools.
5. Validate tool arguments and source context.
6. Execute tools with provenance and audit records.
7. Synthesize citations, limitations and result status.

## Source Rules

- `uci` evidence is permitted only for an explicit UCI/Diabetes 130/130 US Hospitals request.
- Uploaded files use `files.analyze` and never substitute UCI evidence.
- A named dataset must remain named and is never silently replaced.
- An unspecified dataset requires a source clarification.
- Follow-up context is isolated and invalidated by explicit file or dataset topic switches.

## Provider Rules

Provider credentials remain server-side. Browser providers require explicit consent and session-only keys. The backend retries only bounded transient failures and reports provider availability rather than fabricating results.

## Batch 2 Mode Verification

- Local OMNI executes registered browser tools and literature behavior only in local mode.
- Server orchestration never mounts when `dataMode` is local.
- Server API base URLs must be HTTPS outside localhost.
- Server execution schema, role and ownership checks are enforced by backend routes.
