import pathlib

v1_p = pathlib.Path('e:/smart health ai new/backend/app/api/v1.py')
content = v1_p.read_text(encoding='utf-8')

if 'auth/register' not in content:
    # Add timedelta import
    content = content.replace(
        'from datetime import datetime',
        'from datetime import datetime, timedelta'
    )
    # Add auth imports after security import
    content = content.replace(
        'from ...core.security import get_current_active_user',
        'from ...core.security import get_current_active_user'
    )
    
    # Add imports block
    import_block = '''
from ...core.config import settings
from passlib.context import CryptContext
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

def verify_password(plain_password, hashed_password):
    return pwd_context.verify(plain_password, hashed_password)

def get_password_hash(password):
    return pwd_context.hash(password)
'''
    
    # Insert import block after security import
    content = content.replace(
        'from ...core.security import get_current_active_user',
        'from ...core.security import get_current_active_user' + import_block
    )
    
    auth_routes = '''

# Authentication routes
@router.post("/auth/register", summary="Register a new user")
async def register_user(
    username: str,
    email: str,
    password: str,
    role: str = "patient",
    db = Depends(get_db),
    current_user = Depends(get_current_active_user),
):
    from ...models.models import User, UserRole
    from sqlmodel import select
    
    statement = select(User).where(User.email == email)
    existing = db.exec(statement).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    try:
        user_role = UserRole(role)
    except ValueError:
        raise HTTPException(status_code=400, detail="Invalid role")
    
    user = User(
        email=email,
        password_hash=get_password_hash(password),
        role=user_role,
        first_name=username,
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return {"message": "User registered successfully", "user_id": str(user.id)}


@router.post("/auth/login", summary="Login and get access token")
async def login_user(
    username: str,
    password: str,
    db = Depends(get_db),
):
    from ...models.models import User
    from sqlmodel import select
    
    statement = select(User).where(User.email == username)
    user = db.exec(statement).first()
    
    if not user or not verify_password(password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    if not user.is_active:
        raise HTTPException(status_code=400, detail="Inactive user")
    
    access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        subject=str(user.id), expires_delta=access_token_expires
    )
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user_id": str(user.id),
        "role": user.role.value if hasattr(user.role, 'value') else user.role,
    }


@router.get("/auth/me", summary="Get current authenticated user")
async def get_auth_me(
    current_user: User = Depends(get_current_active_user),
):
    return {
        "user_id": str(current_user.id),
        "email": current_user.email,
        "role": current_user.role.value if hasattr(current_user.role, 'value') else current_user.role,
        "is_active": current_user.is_active,
        "first_name": current_user.first_name,
        "last_name": current_user.last_name,
        "institution": current_user.institution,
    }
'''
    content += auth_routes
    v1_p.write_text(content, encoding='utf-8')
    print('Auth routes added successfully')
else:
    print('Auth routes already exist')