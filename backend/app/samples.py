from pathlib import Path

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
SAMPLES_DIR = DATA_DIR / "samples"

SAMPLES = [
    {
        "id": "northwind_wireless",
        "file": "northwind_wireless.txt",
        "name": "Wireless bill with hidden add-ons",
        "description": "A $157.86 phone bill with duplicate storage, an overage on an unlimited plan, and junk fees.",
        "provider": "Northwind Wireless",
        "category": "telecom",
    },
    {
        "id": "metro_power",
        "file": "metro_power.txt",
        "name": "Electricity bill with avoidable fees",
        "description": "A $186.42 power bill with a late fee, meter reading fee, and a cheaper time-of-use tariff available.",
        "provider": "Metro Power & Light",
        "category": "utility",
    },
    {
        "id": "shieldsure_auto",
        "file": "shieldsure_auto.txt",
        "name": "Auto insurance renewal",
        "description": "A $148.20 policy paying above market for full coverage with a roadside add-on.",
        "provider": "ShieldSure Auto Insurance",
        "category": "insurance",
    },
    {
        "id": "streambox",
        "file": "streambox.txt",
        "name": "Streaming subscription stack",
        "description": "A $42.96 subscription with overlapping add-ons and a cheaper comparable plan.",
        "provider": "StreamBox",
        "category": "subscription",
    },
]


def get_sample(sample_id: str) -> dict | None:
    for sample in SAMPLES:
        if sample["id"] == sample_id:
            return sample
    return None


def read_sample(sample: dict) -> bytes:
    return (SAMPLES_DIR / sample["file"]).read_bytes()
