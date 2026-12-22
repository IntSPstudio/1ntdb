from datetime import UTC, datetime, time, timedelta
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from pyintapi.models.timtra import Command, Event, Start
from pyintdb.repositories.prefix_repository import PrefixRepository
from pyintdb.repositories.timtra import Conflict, transaction
from pyintdb.repositories.user_repository import UserRepository


def utc_now():
    return datetime.now(UTC)


def _utc(value):
    if isinstance(value, str):
        value = datetime.fromisoformat(value)
    return value.replace(tzinfo=UTC)


def _zone(user_id, device_zone):
    name = UserRepository().get_preferences(user_id)["time_zone"]
    if name == "local":
        name = device_zone or "UTC"
    try:
        return ZoneInfo(name or "UTC")
    except (ValueError, ZoneInfoNotFoundError) as exc:
        raise Conflict("Check the time zone in Settings.") from exc


def _check_project(project, local_now):
    if not project:
        raise Conflict("Choose an available Timtra project.")
    if project["closes_on"]:
        day = str(project["closes_on"])
        clock = project["closes_time"]
        if isinstance(clock, timedelta):
            clock = str(clock).zfill(8)
        end = datetime.fromisoformat(day + "T" + str(clock if clock is not None else time.max))
        if local_now.replace(tzinfo=None) > end:
            raise Conflict("This project is closed.")


def _format(row, prefix):
    if row:
        for key in ("started_at", "ended_at", "event_at"):
            if row.get(key) is not None:
                row[key] = _utc(row[key])
        if "project_id" in row:
            row["public_ref"] = f"{prefix}-{row['project_id']}"
    return row


def _snapshot(current, now):
    prefix = PrefixRepository().entity_prefix("project") if current["entry"] else None
    _format(current["session"], prefix)
    _format(current["entry"], prefix)
    return dict(current, server_time=now)


def state(user_id: int, totals=False, device_zone=None):
    zone = _zone(user_id, device_zone) if totals else None
    with transaction(user_id) as repo:
        current = repo.current()
        now = utc_now()
        entry = current["entry"]
        if totals and entry:
            midnight = datetime.combine(now.astimezone(zone).date(), time.min, zone).astimezone(UTC)
            total = today = timedelta()
            for row in repo.intervals(entry["project_id"]) + [entry]:
                start = _utc(row["started_at"])
                end = _utc(row["ended_at"]) if row.get("ended_at") else now
                total += end - start
                today += max(timedelta(), end - max(start, midnight))
            current["project_seconds"] = int(total.total_seconds())
            current["today_seconds"] = int(today.total_seconds())
    return _snapshot(current, now)


def command(user_id: int, action: str, data: Command, device_zone=None):
    zone = _zone(user_id, device_zone) if action == "start" else None
    with transaction(user_id, data.revision) as repo:
        current = repo.current()
        session, entry = current["session"], current["entry"]
        project = repo.project(data.project_id) if isinstance(data, Start) else None
        now = utc_now()
        stamp = now.replace(tzinfo=None).isoformat(sep=" ", timespec="microseconds")
        if session and now < _utc((entry or session)["started_at"]):
            raise Conflict("Check the server clock before recording time.")
        if action == "login":
            if session:
                raise Conflict("Already clocked in.")
            repo.login(stamp)
        elif not session:
            raise Conflict("Log in to Timtra first.")
        elif action == "start" and isinstance(data, Start):
            _check_project(project, now.astimezone(zone))
            if not entry or entry["project_id"] != data.project_id:
                if entry:
                    repo.stop(stamp)
                repo.start(session["id"], data.project_id, stamp)
        elif action == "logout":
            if entry:
                repo.stop(stamp)
            repo.logout(stamp)
        elif not entry:
            raise Conflict("No project timer is running.")
        elif action == "stop":
            repo.stop(stamp)
        elif action == "event" and isinstance(data, Event):
            repo.event(session["id"], entry, stamp, data.info)
        else:
            raise ValueError("Invalid Timtra command.")
        return _snapshot(repo.current(), now)


def history(user_id: int, limit: int):
    with transaction(user_id) as repo:
        records = repo.history(limit)
    prefix = PrefixRepository().entity_prefix("project") if records["entries"] or records["events"] else None
    return {key: [_format(row, prefix) for row in rows] for key, rows in records.items()}
