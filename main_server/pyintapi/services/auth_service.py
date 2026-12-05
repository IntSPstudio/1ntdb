from pyintapi.core.security import create_access_token, verify_password
from pyintdb.repositories.user_repository import UserRepository


def authenticate_user(username: str, password: str) -> str | None:
    user = UserRepository().get_by_username(username)
    if user is None:
        return None

    if not verify_password(password, user["password_hash"]):
        return None

    return create_access_token(
        subject=str(user["id"]),
        extra={"username": user["username"], "role": user.get("role", "read")},
    )
