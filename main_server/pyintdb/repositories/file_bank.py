from pyintapi.core.settings import get_settings
from pyintdb.core.db import db_cursor


class LinkConflict(Exception):
    pass


def documents(user_id: int, document_id=None, digest=None):
    query = """SELECT d.id,d.title,d.document_type AS folder,d.created_at,
                      f.mime_type,f.size_bytes,f.sha256
               FROM documents d JOIN file_objects f ON d.id=f.document_id
               WHERE d.status_id=1 AND f.user_id=?"""
    args = [user_id]
    if document_id is not None:
        query += " AND d.id=?"
        args.append(document_id)
    if digest:
        query += " AND f.sha256=?"
        args.append(digest)
    with db_cursor(get_settings().db_main) as cur:
        cur.execute(query + " ORDER BY d.id DESC", tuple(args))
        return cur.fetchall()


def owns_documents(user_id: int, ids: list[int]) -> bool:
    if not ids:
        return True
    placeholders = ",".join("?" for _ in ids)
    with db_cursor(get_settings().db_main) as cur:
        cur.execute(f"""SELECT d.id FROM documents d JOIN file_objects f ON d.id=f.document_id
                        WHERE d.status_id=1 AND f.user_id=? AND d.id IN ({placeholders})""",
                    (user_id, *ids))
        return {row["id"] for row in cur.fetchall()} == set(ids)


def storage_info(user_id, doc_id):
    with db_cursor(get_settings().db_main) as cur:
        cur.execute("""SELECT d.file_path,f.mime_type,f.sha256 FROM documents d
                       JOIN file_objects f ON f.document_id=d.id
                       WHERE d.id=? AND f.user_id=? AND d.status_id=1""", (doc_id,user_id))
        return cur.fetchone()


def register(user_id, title, folder, key, mime, size, digest):
    with db_cursor(get_settings().db_main) as cur:
        cur.execute("INSERT INTO documents (title,document_type,file_path) VALUES (?,?,?)",
                    (title,folder,key))
        doc_id = cur.lastrowid
        cur.execute("""INSERT INTO file_objects (document_id,user_id,mime_type,size_bytes,sha256)
                       VALUES (?,?,?,?,?)""", (doc_id,user_id,mime,size,digest))
        return doc_id


def project_name(user_id, project_id):
    with db_cursor(get_settings().db_work) as cur:
        cur.execute("SELECT title FROM projects WHERE id=? AND user_id=? AND status_id<>4",
                    (project_id,user_id))
        row = cur.fetchone()
        return row["title"] if row else None


def link_document(document_ref, kind, target_ref):
    with db_cursor(get_settings().db_main) as cur:
        cur.execute("""SELECT id FROM document_links WHERE document_ref=? AND target_ref=?
                       AND link_type=? AND status_id=1""", (document_ref,target_ref,kind))
        if not cur.fetchone():
            cur.execute("INSERT INTO document_links (document_ref,target_ref,link_type) VALUES (?,?,?)",
                        (document_ref,target_ref,kind))


def targets(user_id, prefix):
    with db_cursor(get_settings().db_main) as cur:
        concat = "CONCAT(?, f.document_id)" if get_settings().db_backend == "mariadb" else "? || f.document_id"
        cur.execute(f"""SELECT f.document_id,l.target_ref,l.link_type FROM file_objects f
                       JOIN document_links l ON l.document_ref={concat}
                       WHERE f.user_id=? AND l.status_id=1 AND l.link_type IN ('project','product')""",
                    (prefix+"-",user_id))
        return cur.fetchall()


def receipts(user_id):
    with db_cursor(get_settings().db_finance) as cur:
        cur.execute("""SELECT id,title,issued_on FROM receipts WHERE user_id=? AND status_id=1
                       ORDER BY id DESC""", (user_id,))
        rows = {r["id"]:dict(r,document_ids=[],event_ids=[]) for r in cur.fetchall()}
        cur.execute("""SELECT rd.receipt_id,rd.document_id FROM receipt_documents rd
                       JOIN receipts r ON r.id=rd.receipt_id WHERE r.user_id=? AND r.status_id=1
                       ORDER BY rd.document_id""", (user_id,))
        for doc in cur.fetchall():
            if doc["receipt_id"] in rows:
                rows[doc["receipt_id"]]["document_ids"].append(doc["document_id"])
        cur.execute("SELECT id,receipt_id FROM flow WHERE user_id=? AND status_id<>4 AND receipt_id IS NOT NULL",
                    (user_id,))
        for event in cur.fetchall():
            if event["receipt_id"] in rows:
                rows[event["receipt_id"]]["event_ids"].append(event["id"])
        return list(rows.values())


def _set_link(cur, user_id, event_id, receipt_id, previous_id):
    cur.execute("""UPDATE flow SET receipt_id=?,updated_at=CURRENT_TIMESTAMP
                   WHERE id=? AND user_id=? AND status_id<>4
                   AND COALESCE(receipt_id,0)=?""", (receipt_id,event_id,user_id,previous_id or 0))
    if cur.rowcount != 1:
        raise LinkConflict
    cur.execute("""UPDATE expenses SET receipt_id=?,revision=revision+1
                   WHERE user_id=? AND flow_id=?""", (receipt_id,user_id,event_id))


def set_link(user_id, event_id, receipt_id, previous_id):
    with db_cursor(get_settings().db_finance) as cur:
        if receipt_id:
            cur.execute("SELECT id FROM receipts WHERE user_id=? AND id=? AND status_id=1",
                        (user_id,receipt_id))
            if not cur.fetchone():
                raise LinkConflict
        _set_link(cur,user_id,event_id,receipt_id,previous_id)


def insert_receipt(cur, user_id, title, issued_on, doc_ids, document_ref):
    cur.execute("INSERT INTO receipts (user_id,title,issued_on,document_ref) VALUES (?,?,?,?)",
                (user_id, title, issued_on, document_ref))
    receipt_id = cur.lastrowid
    _attach_files(cur, receipt_id, doc_ids)
    return receipt_id


def _attach_files(cur, receipt_id, doc_ids):
    for doc_id in doc_ids:
        cur.execute("INSERT INTO receipt_documents (receipt_id,document_id) VALUES (?,?)", (receipt_id, doc_id))


def save_receipt(user_id, receipt_id, title, issued_on, doc_ids, document_ref, event_id):
    with db_cursor(get_settings().db_finance) as cur:
        if receipt_id:
            cur.execute("SELECT id FROM receipts WHERE id=? AND user_id=? AND status_id=1",
                        (receipt_id,user_id))
            if not cur.fetchone():
                raise LinkConflict
            cur.execute("""UPDATE receipts SET title=?,issued_on=?,document_ref=?,updated_at=CURRENT_TIMESTAMP
                           WHERE id=? AND user_id=?""", (title,issued_on,document_ref,receipt_id,user_id))
            cur.execute("DELETE FROM receipt_documents WHERE receipt_id=?", (receipt_id,))
            _attach_files(cur, receipt_id, doc_ids)
        else:
            receipt_id = insert_receipt(cur, user_id, title, issued_on, doc_ids, document_ref)
        if event_id:
            _set_link(cur,user_id,event_id,receipt_id,None)
        return receipt_id
