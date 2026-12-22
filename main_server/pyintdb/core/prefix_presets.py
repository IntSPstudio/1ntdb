"""First-use prefix registry for both supported database engines."""

from pathlib import Path

from pyintapi.core.settings import get_settings


# Each row contains a public prefix, stable entity key and logical target table.
STANDARD = """
1000 contact main.contacts
1010 document main.documents
1020 order finance.orders
1030 location main.locations
1040 correspondence main.correspondence
1050 task miscellaneous.task_items
1060 journal_entry work.journal_entries
1070 notebook work.note_books
1071 notebook_page work.note_pages
1500 finance_flow finance.flow
1510 budget finance.budgets
1520 receipt finance.receipts
2000 vehicle fleet.vehicles
2010 vin_data fleet.vin_data
2100 vehicle_component fleet.vehicle_components
2110 vehicle_product fleet.vehicle_products
2120 oil_and_chemical products.products
2200 fuel_log fleet.fuel_log
2210 vehicle_service fleet.vehicle_services
2220 odometer_log fleet.odometer_log
3000 product products.products
3010 stock_item products.stock_items
3011 stock_weight_log products.stock_weight_log
3012 stock_quantity_log products.stock_quantity_log
3020 stock_location products.stock_locations
3100 electrical_accessory products.products
3110 electrical_consumable products.products
3120 electronic_component products.products
3200 literature products.products
3210 entertainment products.products
3300 furniture products.products
3310 office_product products.products
3400 outdoor_equipment products.products
3500 hand_tool products.products
3510 power_tool products.products
3520 specialized_tool products.products
3600 paint products.products
3700 food_and_drinks products.products
3800 vehicle_and_equipment_parts products.products
4000 cleaning_product products.products
4010 clothing_and_linen products.products
4020 food_log main.food_log
4030 pharmacy_product products.products
4040 home_appliance products.products
4050 hygiene_product products.products
4060 makeup products.products
4070 kitchen_accessory products.products
4080 storage_equipment products.products
4090 pet_food products.products
4100 pet_item products.products
4110 filter products.products
4500 iot_device products.products
4510 computer_part products.products
4520 computer_peripheral products.products
4530 network_equipment products.products
4540 audio_equipment products.products
4550 computer products.products
5000 project work.projects
5010 building_material products.products
5020 electrical_wire products.products
5030 fastener products.products
5040 specialized_equipment products.products
5500 key_or_card miscellaneous.keys_and_cards
5510 mounting_accessory products.products
5520 garden products.products
5530 oppor_draw_ticket observations.oppor_draw_tickets
9000 product_log system.product_log
9010 vehicle_log system.vehicle_log
9020 event_log system.event_log
"""


def initialize_prefixes(cursor, *, sqlite: bool, prior_schema: bool = False) -> None:
    lock = "" if sqlite else " FOR UPDATE"
    cursor.execute("SELECT preset FROM prefix_installation WHERE id = 1" + lock)
    if cursor.fetchone()[0] is not None:
        return
    cursor.execute("SELECT 1 FROM entity_prefixes LIMIT 1")
    preset = "existing" if cursor.fetchone() else get_settings().prefix_preset
    if preset != "existing":
        cursor.execute("SELECT 1 FROM users LIMIT 1")
        if cursor.fetchone() or prior_schema:
            # Early releases generated public IDs before populating entity_prefixes.
            cursor.execute(Path(__file__).with_name("prefix_defaults.sql").read_text(encoding="utf-8"))
            preset = "existing"
    if preset == "standard":
        for line in STANDARD.strip().splitlines():
            prefix, entity, target = line.split()
            database, table = target.split(".")
            cursor.execute(
                "INSERT INTO entity_prefixes (prefix, entity_name, database_name, table_name, info) "
                "VALUES (?, ?, ?, ?, ?)",
                (prefix, entity, database, table, entity.replace("_", " ").capitalize()),
            )
    cursor.execute("UPDATE prefix_installation SET preset = ?, version = 1 WHERE id = 1", (preset,))
