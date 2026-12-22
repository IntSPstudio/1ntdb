from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Path

from pyintapi.core.auth import require_current_user
from pyintapi.models.saved_views import Favorite, FavoriteInput
from pyintdb.repositories.saved_view_repository import SavedViewRepository

router = APIRouter(prefix="/api/saved-views", tags=["saved views"])
CurrentUser = Annotated[dict, Depends(require_current_user)]
FavoriteId = Annotated[int, Path(ge=1, le=2147483647)]


@router.get("")
def favorites(user: CurrentUser) -> list[Favorite]:
    return [Favorite.model_validate(row) for row in SavedViewRepository().list_for_user(int(user["sub"]))]


@router.post("", status_code=201)
def create_favorite(data: FavoriteInput, user: CurrentUser) -> Favorite:
    values = data.model_dump()
    return Favorite(id=SavedViewRepository().save(int(user["sub"]), values), **values)


@router.put("/{favorite_id}")
def update_favorite(favorite_id: FavoriteId, data: FavoriteInput, user: CurrentUser) -> Favorite:
    values = data.model_dump()
    if SavedViewRepository().save(int(user["sub"]), values, favorite_id) is None:
        raise HTTPException(404, "Favorite not found.")
    return Favorite(id=favorite_id, **values)


@router.delete("/{favorite_id}", status_code=204)
def delete_favorite(favorite_id: FavoriteId, user: CurrentUser) -> None:
    if not SavedViewRepository().delete(int(user["sub"]), favorite_id):
        raise HTTPException(404, "Favorite not found.")
