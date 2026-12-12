"""Install bilingual product groups without allocating public prefixes."""
from pyintapi.core.settings import get_settings
from pyintdb.core.category_presets import category_presets
from pyintdb.core.system_names import make_system_name
from pyintdb.repositories.prefix_repository import PrefixRepository


def category_aliases(cur):
    cur.execute("SELECT category_id, name FROM category_translations WHERE name IS NOT NULL")
    aliases = {}
    for row in cur.fetchall():
        aliases.setdefault(row["category_id"], set()).add(row["name"].casefold())
    return aliases


def set_translation(cur, category_id, language, name):
    cur.execute("SELECT 1 FROM category_translations WHERE category_id = ? AND language_code = ?",
                (category_id, language))
    if cur.fetchone():
        cur.execute("UPDATE category_translations SET name = ? WHERE category_id = ? AND language_code = ?",
                    (name, category_id, language))
    elif name:
        cur.execute("INSERT INTO category_translations (category_id, language_code, name) VALUES (?, ?, ?)",
                    (category_id, language, name))


def install_library(cur, lock_categories, *, sqlite):
    preset_mode = get_settings().product_category_preset
    if preset_mode == "empty":
        return
    classes = {row["entity_name"]: row["prefix"] for row in PrefixRepository().list_system()
               if row["database_name"] == "products" and row["table_name"] == "products"
               and row["status_id"] == 1}

    def pending(locked=False):
        cur.execute("SELECT entity_name FROM category_library" + (" FOR UPDATE" if locked and not sqlite else ""))
        installed = {row["entity_name"] for row in cur.fetchall()}
        return [group for group in category_presets() if group[0] not in installed
                and (preset_mode == "standard" or group[0] in classes)]

    if not pending():
        return
    rows = lock_categories()
    roots = {row["public_prefix"]: row for row in rows if row["public_prefix"]}
    unnumbered = {(row["name"] or "").casefold(): row for row in rows
                  if row["parent_id"] is None and not row["public_prefix"]}
    aliases = category_aliases(cur)
    cur.execute("SELECT category_id, language_code FROM category_translations")
    translated = {(row["category_id"], row["language_code"]) for row in cur.fetchall()}

    def preset(parent_id, prefix, key, english, finnish, existing):
        if existing:
            if existing["status_id"] == 4:
                return None
            category_id = existing["id"]
            original = existing["name"] or ""
            # Respect a locally named root, including the display name.
            if original.casefold() not in {english.casefold(), finnish.casefold(), key, key.replace("_", " ")}:
                return category_id
        else:
            cur.execute("INSERT INTO categories (parent_id, public_prefix, system_name, name) VALUES (?, ?, ?, ?)",
                        (parent_id, prefix, key, english))
            category_id = cur.lastrowid
            original = english
        for language, label in (("en", english), ("fi", finnish)):
            if (category_id, language) not in translated and label != original:
                set_translation(cur, category_id, language, label)
        return category_id

    # Recheck after taking the same write lock as category edits.
    for entity, english, finnish, children in pending(locked=True):
        prefix = classes.get(entity)
        root = roots.get(prefix) if prefix else (
            unnumbered.get(english.casefold()) or unnumbered.get(finnish.casefold()) or unnumbered.get(entity)
        )
        root_id = preset(None, prefix, entity, english, finnish, root)
        if root_id:
            by_name = {}
            for row in rows:
                if row["parent_id"] == root_id:
                    for label in aliases.get(row["id"], set()) | {(row["name"] or "").casefold()}:
                        by_name[label] = row
            for en, fi in children:
                match = by_name.get(en.casefold()) or by_name.get(fi.casefold())
                key = f"{entity}_{make_system_name(en, 'subcategory')}"
                preset(root_id, None, key, en, fi, match)
        cur.execute("INSERT INTO category_library (entity_name, version) VALUES (?, 1)", (entity,))
