from pyintdb.repositories.prefix_repository import PrefixRepository
from pyintapi.core.settings import get_settings
from pyintdb.core.db import DatabaseUnavailable, db_cursor


class OpporRepository:
    def add_draw_ticket(
        self,
        game_code: str,
        price: float,
        barcode: str | None = None,
    ) -> dict:
        prefix = PrefixRepository().entity_prefix("oppor_draw_ticket")
        settings = get_settings()
        try:
            with db_cursor(settings.db_observations) as cur:
                game = self._get_or_create_game(cur, game_code)
                cur.execute(
                    """
                    INSERT INTO oppor_draw_tickets (
                        game_id,
                        price,
                        barcode,
                        main_rows,
                        second_rows,
                        shares
                    )
                    VALUES (?, ?, ?, ?, ?, ?)
                    """,
                    (
                        game["id"],
                        price,
                        barcode,
                        game.get("default_main_rows"),
                        game.get("default_second_rows"),
                        game.get("default_shares"),
                    ),
                )
                ticket_id = cur.lastrowid
        except DatabaseUnavailable as exc:
            raise RuntimeError(str(exc)) from exc

        return {
            "created": True,
            "id": ticket_id,
            "ref": f"{prefix}-{ticket_id}" if ticket_id is not None else None,
            "game": game_code,
            "price": price,
            "barcode": barcode,
        }

    def _get_or_create_game(self, cur, game_code: str) -> dict:
        cur.execute(
            """
            SELECT id, code, name, default_main_rows, default_second_rows, default_shares
            FROM oppor_draw_games
            WHERE code = ?
              AND status_id != 4
            LIMIT 1
            """,
            (game_code,),
        )
        row = cur.fetchone()
        if row is not None:
            return row

        name = game_code.replace("_", " ").replace("-", " ").title()
        cur.execute(
            """
            INSERT INTO oppor_draw_games (code, name)
            VALUES (?, ?)
            """,
            (game_code, name),
        )
        game_id = cur.lastrowid
        return {
            "id": game_id,
            "code": game_code,
            "name": name,
            "default_main_rows": None,
            "default_second_rows": None,
            "default_shares": None,
        }
