# MariaDB compatibility review for 0.1.2

The application account needs SELECT, INSERT and UPDATE on the nine application
databases and DELETE on eleven individual tables. See the [installation
order and grant list](../sql/README.md#users). The optional OSP package was
tested separately from the Core release contents.

| Area | Additional DELETE privileges | Checks |
| --- | --- | --- |
| System | saved_views | User preferences, prefixes, add-on activation, search, saved views |
| Main | Six contact detail tables and location_postal_codes | Contacts, addresses, registries, map coordinates, file references |
| Products | None | Product identifiers, category library, properties, stock and history |
| Fleet | None | VIN data, vehicles, odometer, refueling and linked expenses |
| Finance | expense_items, receipt_documents, order_documents | Expense revisions, receipt and order links, payment review, classes, both order views |
| Work | None | Projects, categories, time tracking, notebooks and journal |
| Miscellaneous | None | Task groups and tasks |
| Observations | None | Draw ticket creation |

## Verification scope

- Read-only inspection of the Linux server covered MariaDB 10.11.14, application
  grants, 108 base tables and two views. Column names, types, nullability and
  referenced tables matched a fresh local installation. No live records were
  edited. Index definitions, existing data and server load were not compared.
- A disposable Windows instance of MariaDB 10.11.14 ran the base schemas and
  the application grants with Connector/Python 1.1.15. An administrator set up
  and isolated test cases. Application operations used a restricted account.
- The initial backend substitution passed 181 of 201 cases. The final temporary
  suite passed 203 cases, including validation and other tests that do not issue
  SQL. The suite used MariaDB fixtures for generated OSP codes, the rollback
  trigger, metadata and seed labels. It compared native dates, times and exact
  decimals by value and accepted ISO timestamps from the OSP API. It included
  journal and observation writes, finance defaults and explicit checks for all
  eleven DELETE privileges and both views.
- SQLite refreshes certain seed labels during connection setup. MariaDB seeds
  them during schema installation. The MariaDB run used the installed Company
  label and did not verify automatic repair of a manually lowercased label.
  The original SQLite-only migration and file checks are not MariaDB tests.
- The temporary integration suite is not part of the standard pytest run.
  Persistent tests in `tests/test_mariadb_compatibility.py` cover the grant
  template and project date/time conversion without a server.

This review covers the current SQL operations. It does not certify every UI
workflow, performance under load, future add-ons or an upgrade from an older
schema. Local offline map files remain separate from the server databases.
