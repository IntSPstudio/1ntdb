# 1NT Database
<img width="2434" height="1274" alt="Index" src="https://github.com/user-attachments/assets/7745c801-281e-49d6-8560-b7caf5a3211f" />

## Do you 1nt database?

This is my idea / vision of a personal ERP system for managing projects, time, expenses, inventory and fleet. It uses Python, a shared API, a desktop web interface and a CLI.

Development starts with SQLite. MariaDB is the long-term server target. Small-business use is a future possibility.

## What It Covers

- **FLEET**: Vehicles and equipment: ownership, fuel stops, maintenance, and mileage in one place.
- **PDB**: Products and stock: a shared catalog, barcodes, storage spots, and what you actually have on hand.
- **TIMTRA**: Time tracking: clocking in and out, project timers, and a clear log of where your hours went.
- **OSITIUM**: Notes and sheets: an integrated notebook with simple spreadsheets connected to your records.

Behind the scenes, it also supports everyday essentials like finances, receipts, contacts, places, tasks, and personal projects.

## Ways to Use It

- **`/portal`** — The main and default workspace for everyday management and browsing.
- **`/prvex`** — A focused mobile view built for products, scanning, and quick stock checks.

## How Things Stay Linked

Everything in the database can carry a **1NT-ID** a permanent reference made up of a four-digit category prefix followed by an item ID. The prefix tells you what kind of thing it is, and the ID stays with that record even as details, labels, or workspaces change over time.

The goal is to build on this with custom shortcuts (**1nt-links**): for example, a QR code inside a vehicle's fuel flap that opens the refueling form with that vehicle already selected, using GPS to suggest the station.

## Status

An active personal project and vision, evolving step by step from simple local use toward broader multi-device and small-business possibilities.

## Server install

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -e .
.\.venv\Scripts\python.exe config.py
.\.venv\Scripts\python.exe run_web.py
```

<sub>Appreciate you taking a look!</sub>
