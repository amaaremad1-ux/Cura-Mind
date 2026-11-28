"""Smart Health AI Security Module.

T0 recovery notes:
- `get_current_user` now returns a `User` (not a wrapper dict or a JSONResponse),
  which is what every API dependency expects.
- Authentication failures raise `HTTPException` so FastAPI produces a correct
  401/403 response instead of serialising an error body as a successful result.
- `get_current_active_user` was previously imported by the router but never
  defined. It now exists and is the single active-user dependency.
"""

from datetime import datetime, timedelta, timezone
import secrets
from typing import Callable

import jwt  # pyright: ignore[reportMissingImports]
from fastapi import Depends, HTTPException, Request, Response, status
from fastapi.responses import JSONResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer, SecurityScopes
from sqlalchemy.orm import Session

from app.core.config import settings
from app.db.session import get_db
from app.models import User

SESSION_COOKIE_NAME = "cura_session"
CSRF_COOKIE_NAME = "cura_csrf"
CSRF_HEADER_NAME = "X-CSRF-Token"
CSRF_EXEMPT_ROUTES = frozenset(
    {
        # (method, path): only the login/registration POSTs and the property of
        # creating a browser session are exempt. Logout (DELETE) is NOT exempt.
        ("POST", "/api/v1/auth/login"),
        ("POST", "/api/v1/auth/register"),
        ("POST", "/api/v1/auth/register/json"),
        ("POST", "/api/v1/auth/session"),
        ("POST", "/api/v1/auth/guest"),
    }
)

# `auto_error=False` lets the same dependency accept either a browser session
# cookie or an API bearer token. Bearer support is intentionally preserved for
# scripts, tests, and non-browser clients.
bearer_scheme = HTTPBearer(auto_error=False)


def create_access_token(
    subject: str | int,
    expires_delta: timedelta | None = None,
    **extra_claims,
) -> str:
    """Create a JWT access token."""
    now = datetime.now(timezone.utc)
    if expires_delta:
        expire = now + expires_delta
    else:
        expire = now + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)

    to_encode = {
        "sub": str(subject),
        "iat": now,
        "exp": expire,
        **extra_claims,
    }

    return jwt.encode(
        to_encode,
        settings.SECRET_KEY.get_secret_value(),
        algorithm=settings.ALGORITHM,
    )


def verify_token(token: str) -> dict:
    """Verify and decode a JWT token."""
    try:
        return jwt.decode(
            token,
            settings.SECRET_KEY.get_secret_value(),
            algorithms=[settings.ALGORITHM],
        )
    except jwt.ExpiredSignatureError:
        return {"error": "token_expired"}
    except jwt.InvalidTokenError:
        return {"error": "invalid_token"}


def user_payload(user: User) -> dict:
    """Serialize the fields the browser is allowed to know about."""
    email = user.email or ""
    return {
        "user_id": str(user.id),
        "email": user.email,
        "role": user.role.value if hasattr(user.role, "value") else str(user.role),
        "is_active": bool(user.is_active),
        "is_guest": email.startswith("guest+") and email.endswith("@anonymous.invalid"),
        "first_name": user.first_name,
        "last_name": user.last_name,
        "institution": user.institution,
    }


def _cookie_secure(request: Request | None) -> bool:
    return bool(settings.COOKIE_SECURE or (request is not None and request.url.scheme == "https"))


def set_session_cookies(
    response: Response,
    token: str,
    csrf_token: str,
    request: Request | None = None,
) -> None:
    """Put the access token in an HttpOnly cookie and issue a CSRF token.

    The access token is never exposed to JavaScript. The CSRF token is a
    double-submit value: it is readable by the same-origin application and must
    be echoed in ``X-CSRF-Token`` for unsafe requests.
    """
    max_age = max(60, int(settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60))
    response.set_cookie(
        SESSION_COOKIE_NAME,
        token,
        max_age=max_age,
        httponly=True,
        secure=_cookie_secure(request),
        samesite=settings.COOKIE_SAMESITE,
        domain=settings.COOKIE_DOMAIN,
        path="/",
    )
    response.set_cookie(
        CSRF_COOKIE_NAME,
        csrf_token,
        max_age=max_age,
        httponly=False,
        secure=_cookie_secure(request),
        samesite=settings.COOKIE_SAMESITE,
        domain=settings.COOKIE_DOMAIN,
        path="/",
    )


def clear_session_cookies(response: Response, request: Request | None = None) -> None:
    for name in (SESSION_COOKIE_NAME, CSRF_COOKIE_NAME):
        response.delete_cookie(
            name,
            path="/",
            domain=settings.COOKIE_DOMAIN,
            secure=_cookie_secure(request),
            httponly=name == SESSION_COOKIE_NAME,
            samesite=settings.COOKIE_SAMESITE,
        )


def new_csrf_token() -> str:
    return secrets.token_urlsafe(32)


def _credentials_error(detail: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail=detail,
        headers={"WWW-Authenticate": "Bearer"},
    )


def _user_from_token(token: str, db: Session) -> User:
    payload = verify_token(token)
    if "error" in payload:
        raise _credentials_error(f"Authentication failed: {payload['error']}")

    user_id = payload.get("sub")
    if user_id is None:
        raise _credentials_error("Invalid authentication credentials")

    user = db.query(User).filter(User.id == str(user_id)).first()
    if user is None:
        raise _credentials_error("User not found")
    return user


def get_current_user(
    request: Request,
    token: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    """Resolve a bearer token or the HttpOnly browser session cookie."""
    resolved = (token.credentials if token else None) or request.cookies.get(SESSION_COOKIE_NAME)
    if not resolved:
        raise _credentials_error("Not authenticated")
    return _user_from_token(resolved, db)


def get_current_active_user(
    current_user: User = Depends(get_current_user),
) -> User:
    """Reject inactive accounts after token validation."""
    if not current_user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Inactive user",
        )
    return current_user


def get_optional_current_user(
    request: Request,
    token: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User | None:
    """Resolve an authenticated or guest user when present, else return None.

    Invalid or expired credentials still fail with 401 so a tampered token is
    never silently downgraded to anonymous.
    """
    resolved = (token.credentials if token else None) or request.cookies.get(SESSION_COOKIE_NAME)
    if not resolved:
        return None
    user = _user_from_token(resolved, db)
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Inactive user",
        )
    return user


def get_user_from_request(request: Request, db: Session = Depends(get_db)) -> User:
    """Extract a user from an Authorization header (non-OAuth2 call sites)."""
    auth_header = request.headers.get("Authorization")
    if not auth_header or not auth_header.startswith("Bearer "):
        raise _credentials_error("Missing or invalid authorization header")
    return _user_from_token(auth_header.split(" ", 1)[1], db)


def require_scopes(required_scopes: list[str]) -> Callable:
    """Placeholder scope dependency kept for compatibility.

    The current user model has roles, not OAuth2 scopes. Call sites should use
    `get_current_active_user` plus `check_user_permission` until a scope model
    is introduced. This function deliberately does not pretend to enforce
    scopes it cannot verify.
    """
    def dependency(
        scopes: list[str] = SecurityScopes(required_scopes),
    ) -> dict:
        return {"scopes": scopes, "required_scopes": required_scopes}
    return dependency


ROLE_GRANTS = {
    "patient": frozenset({"patient"}),
    "researcher": frozenset({"researcher", "patient"}),
    "clinician": frozenset({"clinician", "researcher", "patient"}),
    "site_admin": frozenset({"site_admin", "admin", "clinician", "researcher", "patient"}),
    "admin": frozenset({"admin", "site_admin", "clinician", "researcher", "patient"}),
}


def _role_value(user: User) -> str:
    return user.role.value if hasattr(user.role, "value") else str(user.role)


def check_user_permission(user: User | None, required_role: str) -> bool:
    """Return whether ``user`` has the permission named by ``required_role``.

    The previous implementation inverted the hierarchy, which would have let a
    patient satisfy a clinician check. This version grants a role only the
    permissions listed for it (administrators inherit all permissions).
    """
    if not user:
        return False
    return required_role in ROLE_GRANTS.get(_role_value(user), frozenset())


def require_roles(*allowed_roles: str) -> Callable:
    """FastAPI dependency enforcing one of ``allowed_roles``.

    Administrators and site administrators pass every check. Use
    ``require_roles()`` with no arguments to require authentication only.
    """

    allowed = frozenset(allowed_roles)

    def dependency(current_user: User = Depends(get_current_active_user)) -> User:
        if not allowed:
            return current_user
        role = _role_value(current_user)
        if role in {"admin", "site_admin"}:
            return current_user
        if role in allowed:
            return current_user
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Insufficient permissions",
        )

    return dependency


def _apply_security_headers(response):
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["X-XSS-Protection"] = "1; mode=block"
    response.headers["Strict-Transport-Security"] = (
        "max-age=31536000; includeSubDomains"
    )
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    return response


def setup_security_middleware(app):
    """Setup CSRF protection and security headers."""

    @app.middleware("http")
    async def security_headers(request: Request, call_next):
        if (
            request.method.upper() in {"POST", "PUT", "PATCH", "DELETE"}
            and request.cookies.get(SESSION_COOKIE_NAME)
            and (request.method.upper(), request.url.path) not in CSRF_EXEMPT_ROUTES
        ):
            cookie_token = request.cookies.get(CSRF_COOKIE_NAME)
            header_token = request.headers.get(CSRF_HEADER_NAME)
            if (
                not cookie_token
                or not header_token
                or not secrets.compare_digest(cookie_token, header_token)
            ):
                return _apply_security_headers(
                    JSONResponse(
                        status_code=status.HTTP_403_FORBIDDEN,
                        content={"detail": "CSRF token missing or invalid"},
                    )
                )

        response = await call_next(request)
        return _apply_security_headers(response)
