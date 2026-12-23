# Autonomous Aquatic Skimmer

*Tangle-Free, Low-Cost Surface Vessel for Inland Waterway Restoration*

> **Quick Glance**
>
> - **90%+ Lower Cost:** Under ₹13,000 capex vs. ₹8L+ commercial cleanup boats
> - **Zero Fouling:** Side-mounted paddle wheels shed weeds and floating plastic bags
> - **Passive Skimming:** Submerged mesh intake with zero auxiliary conveyor motors

## Pitch Deck

<!-- TODO: Insert link or relative path to Autonomous_Aquatic_Skimmer_Pitch_Deck_Revised.pdf below -->
> 📄 **Original Pitch Deck (PDF):** [Autonomous Aquatic Skimmer Pitch Deck (Revised)](INSERT_PDF_LINK_OR_PATH_HERE)

---

## The Problem

### The Global Floating Plastic Crisis

- **11–20M metric tons** of plastic enter aquatic ecosystems yearly; **80%+** arrives via runoff and inland rivers.
- **The Critical 1% Window:** Only **~1%** stays afloat; **90%+** bio-fouls and sinks to the benthic floor where retrieval is impossible.
- Surface carpets block sunlight and oxygen, causing hypoxia and algal dead zones.
- **100,000+** marine mammals and **1M+** seabirds are killed every year.

### Hazardous Cleanup & Infrastructure Failure

- Crewed diesel cleanup boats cost **₹1–1.2 lakh/month** in labor and fuel, plus carbon exhaust.
- Manual cleanup exposes workers to pathogen-filled water, toxic industrial runoff, and sharp submerged debris.
- Floating plastics clog floodgate sluices, stormwater canals, and hydroelectric intake grates, causing urban flooding.

### Why Existing Solutions Fail

- **Propeller Fouling (#1 field failure):** Submerged screw thrusters tangle in fishing lines, plastic bags, and weeds; motors burn out within hours.
- **Capital Cost Barrier:** Commercial autonomous vessels (e.g., WasteShark, Clearbot) cost **$10,000–$35,000+**, locking out Tier-2/3 municipal bodies, lake trusts, and developing regions.
- **Power-Hungry & Static:** Motorized conveyors drain batteries in ~2 hours; static booms ($100k–$500k) have zero mobility in calm lakes, marinas, or corners.

---

## Original Concept & Solution (v1 Architecture)

The original v1 pitch is built around a **Twin PVC Pontoon Catamaran** with:

- **Partially Submerged Mesh Bin:** Stainless mesh sitting **5–10 cm below the waterline** so water flows through while plastic waste is trapped passively (no conveyor motors).
- **Top-Hinged Flap Gate:** Passive one-way acrylic valve that swings inward under forward flow and seals shut via buoyancy and back-stops when stopped or turning to prevent backflow.
- **Tangle-Resistant Paddle Wheels:** Side-mounted, high-torque paddle wheels with splash guards that slap over weeds and bags without shaft wrapping.

### Operational Flow (`Sweep → Collect → Seal → Return Home`)

1. **Hydrodynamic Intake:** Forward motion draws water through the mesh with minimal drag and no bow-wave rejection.
2. **One-Way Flap:** Forward pressure opens the acrylic gate; stopping seals it.
3. **Paddle Steering:** Independent PWM speed on twin paddle wheels enables 360° zero-radius skid steering with no rudders.
4. **Autonomous Navigation:** GPS + IMU hold straight sweep lanes, waterproof ultrasonics avoid obstacles, and a bin sensor triggers Return-to-Home when full.

---

## Electronics Architecture (v1 Baseline)

```mermaid
flowchart LR
    S[Sensors] --> E[ESP32]
    E --> H[BTS7960 H-Bridges]
    H --> M[JGB37-520 Motors]
```

**Signal flow:** `Sensors → ESP32 → BTS7960 H-Bridges → JGB37-520 Motors`

### Key Engineering Choices

- `JSN-SR04T` waterproof ultrasonic sensors (avoids corrosion of open sensors).
- `2× BTS7960 43A` H-Bridge drivers (replaces L298N which burns out above 2A; handles high stall current with thermal protection).
- `2× JGB37-520 12V 66 RPM` all-metal gear motors (avoids stripped gears and water foaming from high-RPM motors).
- `ESP32 + NEO-6M GPS + IP67 enclosure` with `PG9` waterproof cable glands and kill switch.

---

## Original Bill of Materials (v1 Pitch Estimate)

| Component | Specification | Estimated Cost |
|---|---|---:|
| Microcontroller | ESP32 Dev Board (Wi-Fi + BLE) | ₹379 |
| Propulsion Motors | 2× JGB37-520 12V 66 RPM Gear Motors | ₹998 |
| Motor Drivers | 2× BTS7960 43A H-Bridge Drivers | ₹598 |
| Obstacle / Bin Sensors | 2× JSN-SR04T Waterproof Ultrasonic | ₹450 |
| Navigation & IMU | Ublox NEO-6M GPS + Compass Module | ₹429 |
| Power System | 12.8V LiFePO4 pack | ₹2,100 |
| Enclosure & Safety | IP67 Box + PG9 Glands + Kill Switch | ₹600 |
| Hull & Mechanical | PVC Pontoons, Stainless Mesh Bin, Acrylic Gate | ₹2,500 |

> **Total Autonomous Prototype Cost:** **₹8,054 (~$98 USD)**
>
> **Optional Add-On:** FlySky FS-i6X long-range RC transmitter (+₹6,299) → **~₹14,350** with manual override

---

## Market Scope & Revenue Model

**Market growth:** **$370M (2025) → $520M+ by 2032 (5.1% CAGR)** — targeted at Tier-2/3 municipal lakes, canals, and eco-resorts.

### Revenue Streams

1. **RaaS (Robotics-as-a-Service):** ₹20–25k/month contracts for water boards and lake trusts (zero upfront capex friction).
2. **B2G Sales & AMC:** Hardware sales to smart-city sanitation boards bundled with mandatory 15–20% Annual Maintenance Contracts.
3. **DaaS & CSR Credits:** Live water-quality Data-as-a-Service (pH, TDS, turbidity maps) plus ESG/CSR-sponsored fleets via plastic offset credits.

---

## Real-World Hardware Build & Design Log

The project is now moving from the original university pitch concept into real-world fabrication. Engineering decisions, rationale, rejected alternatives, and build changes are tracked in [`skimmer_design_log.md`](./skimmer_design_log.md).

### Active Roadmap

- **Phase 1 — Single-Bot v1:** Lightweight PVC bridge, quick-detach passive net sock, emergency recovery rope, and Phase-2-ready hardware provisions.
- **Phase 2 — Two-Bot Cooperative Pair-Trawler:** Two coordinated vessels deploying a shared net between them for wider sweeps.

> **Additive-Only Policy:** `skimmer_design_log.md` is an additive engineering notebook. Existing entries must never be deleted unless explicitly requested by the user or directly superseded by a confirmed change. All updates must be additive so design history, rationale, and rejected or alternative concepts are never lost.

---

## The Team

- Soham
- Prabhnoor
- Aarushi
