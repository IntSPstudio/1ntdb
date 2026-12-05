from pyintdb.repositories.oppor_repository import OpporRepository


def add_oppor_draw_ticket(
    game_code: str,
    price: float,
    barcode: str | None = None,
) -> dict:
    return OpporRepository().add_draw_ticket(
        game_code=game_code,
        price=price,
        barcode=barcode,
    )
