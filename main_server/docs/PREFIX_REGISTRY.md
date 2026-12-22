# Public reference prefixes

A reference such as `2210-1001` identifies service record 1001 in a standard installation. The four-digit prefix identifies the record type. The numeric suffix keeps the existing record number, including short values such as `2000-1`.

Select `standard` (default) or `empty` in the release configuration wizard or set `PREFIX_PRESET` before the first system database connection. Both SQLite and MariaDB record the choice and version in `prefix_installation`. A populated registry is adopted as `existing`. Existing references and OSP's nine-digit software codes retain their meanings.

| Prefix range | Standard use |
| --- | --- |
| 0000–0999 | Legacy mappings |
| 1000–1499 | Main, including personal tasks, journals and notebooks |
| 1500–1999 | Finance |
| 2000–2999 | Fleet |
| 3000–3999 | Main Products |
| 4000–4499 | Household |
| 4500–4999 | Computing |
| 5000–5499 | Work |
| 5500–5599 | Miscellaneous |
| 5600–5999 | Future standard categories |
| 6000–8999 | Optional extensions |
| 9000–9999 | System |

## Assignments

The following registry entries reserve logical targets. A reservation can precede implementation of its feature. Product classes can share the same product table. In Settings > Product classifications, assign the desired class prefix to a primary root category. New products inherit that prefix and keep it through subsequent category edits. A service event can refer to an existing product by its issued ID.

| Prefix | Entity key | Logical target |
| --- | --- | --- |
| 1000 | contact | main.contacts |
| 1010 | document | main.documents |
| 1020 | order | finance.orders |
| 1030 | location | main.locations |
| 1040 | correspondence | main.correspondence |
| 1050 | task | miscellaneous.task_items |
| 1060 | journal_entry | work.journal_entries |
| 1070 | notebook | work.note_books |
| 1071 | notebook_page | work.note_pages |
| 1500 | finance_flow | finance.flow |
| 1510 | budget | finance.budgets |
| 1520 | receipt | finance.receipts |
| 2000 | vehicle | fleet.vehicles |
| 2010 | vin_data | fleet.vin_data |
| 2100 | vehicle_component | fleet.vehicle_components |
| 2110 | vehicle_product | fleet.vehicle_products |
| 2120 | oil_and_chemical | products.products |
| 2200 | fuel_log | fleet.fuel_log |
| 2210 | vehicle_service | fleet.vehicle_services |
| 2220 | odometer_log | fleet.odometer_log |
| 3000 | product | products.products |
| 3010 | stock_item | products.stock_items |
| 3011 | stock_weight_log | products.stock_weight_log |
| 3012 | stock_quantity_log | products.stock_quantity_log |
| 3020 | stock_location | products.stock_locations |
| 3100 | electrical_accessory | products.products |
| 3110 | electrical_consumable | products.products |
| 3120 | electronic_component | products.products |
| 3200 | literature | products.products |
| 3210 | entertainment | products.products |
| 3300 | furniture | products.products |
| 3310 | office_product | products.products |
| 3400 | outdoor_equipment | products.products |
| 3500 | hand_tool | products.products |
| 3510 | power_tool | products.products |
| 3520 | specialized_tool | products.products |
| 3600 | paint | products.products |
| 3700 | food_and_drinks | products.products |
| 3800 | vehicle_and_equipment_parts | products.products |
| 4000 | cleaning_product | products.products |
| 4010 | clothing_and_linen | products.products |
| 4020 | food_log | main.food_log |
| 4030 | pharmacy_product | products.products |
| 4040 | home_appliance | products.products |
| 4050 | hygiene_product | products.products |
| 4060 | makeup | products.products |
| 4070 | kitchen_accessory | products.products |
| 4080 | storage_equipment | products.products |
| 4090 | pet_food | products.products |
| 4100 | pet_item | products.products |
| 4110 | filter | products.products |
| 4500 | iot_device | products.products |
| 4510 | computer_part | products.products |
| 4520 | computer_peripheral | products.products |
| 4530 | network_equipment | products.products |
| 4540 | audio_equipment | products.products |
| 4550 | computer | products.products |
| 5000 | project | work.projects |
| 5010 | building_material | products.products |
| 5020 | electrical_wire | products.products |
| 5030 | fastener | products.products |
| 5040 | specialized_equipment | products.products |
| 5500 | key_or_card | miscellaneous.keys_and_cards |
| 5510 | mounting_accessory | products.products |
| 5520 | garden | products.products |
| 5530 | oppor_draw_ticket | observations.oppor_draw_tickets |
| 9000 | product_log | system.product_log |
| 9010 | vehicle_log | system.vehicle_log |
| 9020 | event_log | system.event_log |

## Custom installations and extensions

The standard product group `3800` covers vehicle and equipment parts and
accessories, including parking heater parts. Existing installations with a
free 3800 can register it with
`1ntdb prefix add 3800 vehicle_and_equipment_parts products products`.
The category library uses the registered number even when a custom installation
assigns a different prefix.

The [Portal add-on host](ADDONS.md#permanent-identity-and-prefix-ownership)
allocates one free number in 6000–8999 per declared entity on activation.
The UUID owns the original namespace in `plugin_registry` permanently.
All assigned numbers remain in `entity_prefixes` across removal and reinstall.
Legacy hundred-prefix blocks are excluded from the free pool.

Product groups are independent of numbering. With `PREFIX_PRESET=empty` and
`PRODUCT_CATEGORY_PRESET=standard`, the product library starts without numbers.
For example, `1ntdb prefix add 0550 food_and_drinks products products` connects
the supplied food and drinks group to 0550. With `PRODUCT_CATEGORY_PRESET=empty`,
the application skips automatic product group installation and keeps existing rows.

On an empty installation, register the keys required by the features you use. For example, assign a catalog prefix with `1ntdb prefix add 3400 product products products`. Use the entity keys and targets above for built-in features. A registered number stays allocated even when its entry is inactive. The system range is reserved in both presets.

### Legacy block commands

Do not run these commands for new Portal packages. Older installations used
`1ntdb prefix install-extension osp` to reserve a whole block with offsets
0, 10, 20 and 30. OSP reuses those entries on activation. Its nine-digit
Access codes remain separate.

For a custom module, run `1ntdb prefix install-extension workshop --preferred 6500`. Use the returned block when assigning its entities, for example `1ntdb prefix add 6510 repair workshop repairs --extension workshop` if 6500–6599 was allocated. The resulting key is `workshop.repair`.

## Notebook record references

The standard preset uses `1070-<book_id>` and `1071-<page_id>`. A page ID is
unique across books. Existing rows use the same numbering as new rows. Startup
reconciles the old standard `miscellaneous.notebooks` reservation and adds the
page prefix when available. Empty presets retain their manual allocation policy.
The authenticated lookup endpoint checks ownership and visibility before
returning a title. The 9030 catalog identifies views.

## System view references

Portal Settings → Add-ons (`9030-1045`) manages activation and shows package
details. Projects (`9030-1032`) contains Project management and an Add-ons section for enabled packages. The shared add-on
records view (`9030-1036`) requires `plugin_id` for packages without a menu.
The add-on menu (`9030-1037`) requires `plugin_id`. Lists (`9030-1038`) and
create forms (`9030-1050`) also require `view_id`. Edit forms (`9030-1051`)
add `record_id`. The split record detail (`9030-1052`) requires `plugin_id`,
`view_id` and `record_id`. The history selectors stay inside that destination.
OSP uses the same detail template for releases, products and version history
entries. Version history uses the shared list, create, detail and edit
templates with `view_id=history`.
All add-ons share these destinations.

9030 is reserved for the built-in navigation catalog in both installation presets. Its entries are shipped in `pyintapi/core/view_registry.py`. The first digit after the dash identifies the interface.

| View references | Interface | Status |
| --- | --- | --- |
| `9030-1xxx` | Portal (`/portal`) | Implemented |
| `9030-2xxx` | Prvex (`/prvex`) | Implemented |
| `9030-3xxx` | Core (`/core`) | Proposed development range |
| `9030-4xxx` | Desktop (`/desktop`) | Proposed development range |
| `9030-5xxx` | POSCon (`/poscon`, working name) | Proposed development range |
| `9030-6xxx` | Ositium (`/ositium`) | Implemented |

Portal search opens the map with `9030-1008`. There is no map navigation
menu entry. The existing System settings view (`9030-1044`) controls access.

Portal Calendar uses `9030-1009`. All months share this destination.
Logger uses `9030-1010` for entry and `9030-1013` for the All events table.

Use `1ntdb view list --surface ositium` for the book picker (6020, `/ositium`),
book (6021, `/ositium/{book_id}`) and page (6022, `/ositium/{book_id}/{page_id}`).
The create and rename dialogs share the book and page destinations.

Portal File bank uses `9030-1039`. Receipt bank list, create and edit use
`9030-1510` through `9030-1512`. Editing requires `receipt_id`.

Portal account list, create and edit use `9030-1450` through `9030-1452`.
Payment cards use `9030-1460` through `9030-1462` in the same order.
Project groups use `9030-1470` through `9030-1472` and project classes use
`9030-1480` through `9030-1482` for list, create and edit in Settings → Database.
The Projects shortcut reuses Timtra (`9030-1002`). Open Project uses
`9030-1520`, New Project uses `9030-1521` and Edit Project uses `9030-1522`
with `project_id`. All Projects uses `9030-1523` for both list and tree layouts.
These views open inside the Projects menu.

Portal Finance uses `9030-1500` for Orders, `9030-1501` for New order and
`9030-1502` for Pending confirmation and `9030-1503` for editing an order
by `order_id`. Order details expand within the list.
Add expense uses `9030-1504` and Edit expense uses `9030-1505` with `expense_id`.

The catalog lists implemented destinations. Add entries for the planned interfaces as their screens become available. Other suffix ranges remain unassigned.

For example, `9030-1361` identifies the create form in the product subcategory registry. Use `1ntdb view list --surface portal` or `--surface prvex` for the current inventory, and `1ntdb lookup 9030-1361` to resolve a target. Lookup returns navigation metadata. Portal search opens supported destinations that require no additional context.

Count workspace pages and distinct list, create, detail and edit destinations once per surface. Shared settings opened from another surface belong to the portal registry. Count notebook books and pages as templates. Filters, transient dialogs, expanded settings sections, individual database rows and planned links do not receive individual view numbers. Record-specific destinations declare the context they require.

When adding or changing a navigable screen, update its catalog entry in the same change. During development, view numbers may change within their interface range. Update affected examples and tests together with the catalog. Existing local references take precedence in lookup.
