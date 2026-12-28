# ⛵ ShoreLasso

*Decoupled Air-Scout & Dry Shore-Winch Purse-Seine System for Low-Cost Inland Waterway Plastic Removal*

![60 cm ShoreLasso Air-Scout Showcase](./assets/air_scout_showcase.png)

> **Active Build:** **Robotics Club, IIT Ropar — Showcase Prototype**

- **Zero Wet Payload on Water:** Featherlight Air-Scout (`~1.4 kg` prototype / `<2.5 kg` field-scale) never carries trash; a dry shore winch handles 100% of heavy hauling (`20–40 kg` at field scale).
- **100% Weed & Bag Immune:** Zero submerged propellers or conveyors (`~0.64 cm` bare draft on the 60 cm prototype; `<5 cm` field spec) skims cleanly over water hyacinth and polythene bags.
- **Zero-Human-Touch Capture & Unloading:** Continuous bottom-hem drawstring + **45° one-way ramp peg** closes the net pouch around floating bottles, slips off automatically, and hauls debris straight up a wetted **20° ramp**.
- **Ultra-Low Cost & Scalable:** **₹8,428** all-new showcase prototype (**~₹5,000–₹5,900** with club battery/PSU/MCU inventory) | **₹17,100** field-hardened prototype | Scales commercially to **ShoreLasso Pro** at **₹1.28 Lakh**.

---

## Pitch Deck & Presentation

<!-- TODO: Insert link or relative path to the ShoreLasso Pitch Deck PDF / Canva Deck below -->
> 📄 **ShoreLasso Pitch Deck:** [Insert Pitch Deck PDF / Slide Link Here](INSERT_DECK_LINK_OR_PATH_HERE)

---

## The Problem

- **Global & Inland Floating Plastic Crisis:** **11–20M metric tons** of plastic enter aquatic ecosystems annually (**80%+** via runoff and inland rivers). Only **~1%** remains afloat while **90%+** bio-fouls and sinks permanently; **100,000+** marine mammals and **1M+** seabirds die every year.
- **Hazardous Manual Cleanup:** Crewed diesel cleanup boats cost **₹1–1.2 lakh/month** in labor and fuel, while manual collection exposes workers to pathogen-filled water, toxic runoff, and sharp submerged debris.
- **Why Conventional Skimmer Boats Fail:**
  - *Submerged Propeller Fouling:* Screw thrusters tangle in fishing lines, polythene bags, and weeds within hours.
  - *Payload & Conveyor Drag:* Hauling wet debris and running onboard conveyors drains small batteries in under 2 hours and risks capsizing.
  - *Capital Barrier:* Commercial autonomous skimmers (WasteShark, Clearbot) cost **$10,000–$35,000+**, pricing out Tier-2/3 municipal lakes, temple tanks, and local water boards.

---

## The ShoreLasso Solution (Architectural Inversion)

ShoreLasso solves the wet-payload trap by **decoupling locomotion from trash hauling**. Instead of forcing a small battery-powered hull to carry heavy, waterlogged debris, the Air-Scout only tows an **unloaded** floating net curtain around surface litter, leaving 100% of the heavy pulling and unloading to dry shore power.

![ShoreLasso Concept Overview — Air-Scout, Floating Purse-Seine Loop, Dry Shore Winch and Ramp](./assets/lassobot_concept.png)

### Zero-Human-Catch Operating Cycle (Two-Stage Drawstring & 45° Peg)

The 5 m demo net (15 m at field scale) starts as an **open floating curtain**—never a closed loop—with **Wing A** hooked onto a **45° upward-angled one-way peg** at the ramp mouth and **Wing B** clipped to the Air-Scout's stern pin-drop latch. One continuous **2 mm floating polypropylene drawstring** runs from the dry shore winch, passes freely through Wing A's bottom ring, threads through slick **20 mm bottom-hem curtain rings**, and terminates permanently on Wing B's **25 cm vertical V-bridle**.

1. **Shore Setup & Encirclement (Open U-Loop):** Wing A sits on the 45° peg while the Air-Scout sweeps around floating bottles, unspooling the floating curtain into a wide U-shape. Because the drawstring rides inside the bottom hem, zero rope cuts across the bottle patch.
2. **Drive-By Pin-Drop (Zero Human Handoff):** The Air-Scout sweeps back to the ramp mouth (`~0.8–1.0 m` to the right of Wing A), triggers its **MG90S 180° servo** to release Wing B into the water, and parks clear. No human ever catches a ring.
3. **Stage 1 — Automatic Pouch Closure:** The shore winch begins reeling. Because Wing A is pinned on the 45° peg while the drawstring slides freely through Wing A's ring, **only Wing B moves first**—pulling flush against Wing A to seal the U-loop with zero sideways skew.
4. **Stage 2 — Simultaneous Auto-Slip & Ramp Dump:** The instant Wing B locks against Wing A, full winch tension transfers up the wetted **20° ramp**, smoothly slipping Wing A off the angled peg and hauling both wings up together directly onto a dry collection tray. If the scout loses power or comms mid-pond, the floating line serves as an automatic shore recovery tether.

---

## System Architecture

![ShoreLasso Prototype Technical System Block Diagram](./assets/system_block_diagram.png)

### 1. Showcase Air-Scout Boat (`~1.4 kg`, `600 × 380 × 55 mm`)

| Attribute | Showcase Prototype Specification | Engineering Rationale |
| --- | --- | --- |
| **Hybrid Sandwich Hull** | **50 mm Closed-Cell XPS Foam** core (`<400 g`) + **laser-cut 3 mm Plywood** *(or 3 mm Matte Acrylic)* top deck + **Matte Adhesive Vinyl Wrap** | Ultra-light, unsinkable, `~0.64 cm` bare draft, `GM_T = 182 cm`. Deck cut on TL Lab's **SIL Accucut 1212 (100W CO₂ laser)** — *never laser-cut PVC Sunboard or XPS foam*. |
| **Avionics Canopy** | One-piece vacuum-formed **0.5 mm clear PETG dome** (**Mayku FormBox**) or 3 mm clear acrylic hatch + **5 V Cyan Status LEDs** (`GPIO 23 + 330 Ω`, 40% cap) | Seamless splash protection showcasing tidy internal wiring and live link-status LEDs. |
| **3D-Printed Parts** | **Bambu Lab H2S** (PETG / ABS / ASA): twin `+5°` motor pylons on a **350 mm cross-brace**, merged **figure-8 double prop shrouds**, twin **45° swept weed-free skegs**, centerline stern pin-drop latch | `+5°` upward prop tilt directs slipstream strictly aft/upward (zero empty PET bottle blowback); figure-8 shrouds eliminate overhanging snags. |
| **Propulsion** | **2× A2212 1000KV BLDC** + **2× SimonK 30A ESCs** (**RED BEC wires removed**) + **1045 CW/CCW props** + hub reducer rings + M5 Nyloc nuts | Firmware caps cruise at **55% throttle** (`0.40–0.55 m/s` towing prevents bottle duck-under). Optional **75% Sport Mode** (with 20 A fuse) for bare-hull sprint runs (`~1.8–2.2 m/s`). |
| **Power & Release** | **Bonka 3S 2200 mAh 35C LiPo** (recessed forward bay) → XT60 + **15 A fuse** + **15 A rocker switch** → ESC bus + **LM2596 5.00 V Buck** (`+ 1000 µF` cap) → **ESP32-WROOM-32** + **MG90S 180° servo** (`GPIO 21`, `25°` lock / `115°` drop) | Boat 5 V rail draws `0.37 A` cruise / `1.40 A` peak (safely within LM2596 continuous rating). Disconnect 5 V jumper when flashing ESP32 over USB. |

### 2. Mechanical Blueprint & Field-Scale Reference

![Air-Scout Mechanical Blueprint Showing CG, CLR, +5 Degree Elevated Pushers, Swept Skegs, and Isolated Compass Mast](./assets/air_scout_blueprint.jpg)

*Orthographic reference showing longitudinal **CG / CLR** alignment, anti-dive bow rake, **+5° upward prop wash**, **45° swept rear skegs**, centerline stern pin-drop latch, and field-scale upgrades (IP65 box, elevated compass mast, and orange vision deck patch for Phase B OpenCV tracking).*

### 3. Dry Shore Station, Winch & Staged Control

- **Dry Shore Winch (Showcase Build):** **12 V 30 RPM Johnson Grade A Geared Motor** (`25.9 kg·cm`, 6 mm D-shaft) + 3D-printed `30–40 mm` spool driven by a **BTS7960 43A H-Bridge** on a **12 V 5 A AC-DC Adapter / Bench PSU** *(upgrades to a self-locking 12 V worm-gear wiper motor + 12 V 20 A SMPS / 18 Ah SMF battery for 20–40 kg field-scale hauls)*.
- **Anti-OCP Soft-Start & Active Dynamic Braking:** Because Johnson spur gears are not self-locking and startup surges (`~7.5 A`) can trip a `12 V 5 A` adapter's OCP, firmware drives `RPWM`/`LPWM` at **20 kHz** with a **1.28 s soft-start ramp** (`4 counts / 20 ms`), caps payout at **40% duty**, and holds `R_EN + L_EN = HIGH` (`GPIO 22`) so `RPWM = LPWM = 0` engages **Active Low-Side Dynamic Braking**.
- **Control Link (Phase A & Phase B):**
  - **Phase A (Manual Control):** Shore **ESP32-WROOM-32** + **PS2 Joystick** (`3.3 V` VCC) + pushbuttons + E-Stop communicating over **2.4 GHz ESP-NOW** (`<5 ms` latency, `100–200 m` range, `>500 ms` watchdog kills ESCs to `1000 µs`).
  - **Laptop Mission Control & Phase B Vision:** Shore ESP32 connects to a laptop over **USB-Serial** for live UI / keyboard control and **Phase B OpenCV** planar homography using a smartphone (`DroidCam`/`IP Webcam`) or elevated 4 m pole 1080p webcam.

---

## Verified ESP32 Pinout & Electrical Rules

Both nodes avoid all **ADC2 pins** (incompatible with ESP-NOW/Wi-Fi), boot-strapping pins (`GPIO 0, 2, 5, 12, 15`), and `INPUT_PULLUP` on input-only pins (`GPIO 34–39`).

### Boat Node (`Air-Scout ESP32-WROOM-32`)

| ESP32 GPIO | Mode | Peripheral | Critical Electrical & Firmware Rule |
| --- | --- | --- | --- |
| **GPIO 18** | `OUT_PWM (50 Hz)` | Left SimonK 30A ESC | `1000 µs` arm (3 s); `1100–1595 µs` active (55% cap). **Remove RED BEC wire.** |
| **GPIO 19** | `OUT_PWM (50 Hz)` | Right SimonK 30A ESC *(or Rudder)* | Identical 50 Hz timing. **Remove RED BEC wire.** |
| **GPIO 21** | `OUT_PWM (50 Hz)` | MG90S 180° Pin-Drop Servo | Powered from 5.00 V LM2596 + `1000 µF` cap (`25°` lock / `115°` release). |
| **GPIO 23** | `OUT_DIG` | 5 V Status LED / WS2812B DIN | `330 Ω` series resistor on WS2812B data line; cap brightness at 40%. |
| **GPIO 34** | `IN_ADC1` | *(Optional)* 3S Voltage Divider | `100 kΩ + 27 kΩ` scales `12.6 V` → `2.68 V` safely on ADC1. |

### Shore Node (`Controller + Winch ESP32-WROOM-32`)

| ESP32 GPIO | Mode | Peripheral | Critical Electrical & Firmware Rule |
| --- | --- | --- | --- |
| **GPIO 34 / 35** | `IN_ADC1` | PS2 Joystick `VRY` / `VRX` | Power joystick VCC from **3.3 V**; apply `±250` count deadband around `2048`. |
| **GPIO 25** | `INPUT_PULLUP` | Pin-Drop Trigger Button | Active-LOW with debounce to prevent accidental mid-pond drop. |
| **GPIO 26 / 27** | `INPUT_PULLUP` | Winch `HAUL` / `PAYOUT` Buttons | Active-LOW; `HAUL` triggers 1.28 s soft-start, `PAYOUT` capped at 40%. |
| **GPIO 32** | `INPUT_PULLUP` | Software E-Stop Toggle | Sends `estop=1` to kill Boat ESCs and immediately engages active winch brake. |
| **GPIO 16 / 17** | `OUT_PWM (20 kHz)` | BTS7960 `RPWM` / `LPWM` | Mutually exclusive 8-bit LEDC PWM; always clear opposite channel to `0` first. |
| **GPIO 22** | `OUT_DIG` | BTS7960 `R_EN + L_EN` (Tied) | Hold `HIGH` for Haul, Payout, and **Active Brake**; `LOW` only to coast. Power BTS7960 VCC from **3.3 V**; leave `R_IS`/`L_IS` disconnected. |

---

## Carrier Electronics Schematics & Verification

Two electrically isolated carrier boards are built as one EasyEDA Pro project (`ShoreLasso Carrier v1`): **`Board_Boat_Carrier`** (Air-Scout 3S battery, 5 V buck, ESP32/servo/ESC/LED interfaces) and **`Board_Shore_Carrier`** (12 V shore input, 5 V buck, ESP32/joystick/BTS7960/switch interfaces). Both boards are verified with **0 ERC errors** and programmatic netlist safety audits covering exact pin maps, capacitor placement, isolation boundaries, DNP/Exclude-from-PCB properties, and locked LCSC part numbers.

![Boat Node Carrier Schematic](./exports/Board_Boat_Carrier/Board_Boat_Carrier_Schematic.png)

![Shore Node Carrier Schematic](./exports/Board_Shore_Carrier/Board_Shore_Carrier_Schematic.png)

| Board | Schematic Deliverables | Netlists & Audit | Carrier PCB BOM | Reproducible Build / Verification |
| --- | --- | --- | --- | --- |
| **`Board_Boat_Carrier`** | [High-res PNG](./exports/Board_Boat_Carrier/Board_Boat_Carrier_Schematic.png) · [PDF](./exports/Board_Boat_Carrier/Board_Boat_Carrier_Schematic.pdf) | [Protel2 Netlist](./exports/Board_Boat_Carrier/Board_Boat_Carrier_Netlist.net) · [JLCEDA Netlist](./exports/Board_Boat_Carrier/Board_Boat_Carrier_Netlist_JLCEDA.json) · [Audit JSON](./exports/Board_Boat_Carrier/Board_Boat_Carrier_Audit.json) | [BOM CSV](./exports/Board_Boat_Carrier/Board_Boat_Carrier_BOM.csv) *(DNP / Exclude from PCB marked)* | [02 build](./scripts/02_boat_carrier.js) · [04 audit/export](./scripts/04_audit_and_export.js) |
| **`Board_Shore_Carrier`** | [High-res PNG](./exports/Board_Shore_Carrier/Board_Shore_Carrier_Schematic.png) · [PDF](./exports/Board_Shore_Carrier/Board_Shore_Carrier_Schematic.pdf) | [Protel2 Netlist](./exports/Board_Shore_Carrier/Board_Shore_Carrier_Netlist.net) · [JLCEDA Netlist](./exports/Board_Shore_Carrier/Board_Shore_Carrier_Netlist_JLCEDA.json) · [Audit JSON](./exports/Board_Shore_Carrier/Board_Shore_Carrier_Audit.json) | [BOM CSV](./exports/Board_Shore_Carrier/Board_Shore_Carrier_BOM.csv) *(DNP / Exclude from PCB marked)* | [03 build](./scripts/03_shore_carrier.js) · [05 audit/export](./scripts/05_audit_and_export_shore.js) |

*Carrier BOM note:* these CSV files are the **SMD/carrier-board reference BOM — separate from the Showcase Prototype procurement BOM below**.

**Reproducible tooling:** EasyEDA Pro CLI scripts live in [`scripts/`](./scripts/) with the shared invocation wrapper [`scripts/run_invoke.sh`](./scripts/run_invoke.sh). Standalone NGSpice power-verification decks live in [`spice/`](./spice/): [Boat 5 V brownout / MG90S surge](./spice/boat_5v_brownout.cir) and [Shore 12 V winch soft-start / 5 A OCP](./spice/shore_winch_softstart.cir).

**Electrical-hardening callouts:**
- **Off-board high-current isolation:** the off-board `14 AWG` propulsion harness is isolated as **DNP / Exclude from PCB**; high-current paths remain off-board and enter the carrier only through terminal headers.
- **3.3 V → 5 V LED level shifting:** an `SN74AHCT1G125` level shifter on `GPIO 23` drives the 5 V status LED/WS2812B data line, with an optional `JP_LED_BYPASS` link.
- **USB flashing isolation:** `JP_USB_BOAT` and `JP_USB_SHORE` isolate the USB 5 V feed from the ESP32 `VIN` rail when flashing over USB.
- **KY-023 / EC-1260 joystick header:** `J_JOY` matches the standard PS2 joystick silkscreen exactly — pin 1 `GND`, pin 2 strictly **3.3 V**, pin 3 `VRX`, pin 4 `VRY`, pin 5 `SW` NC.
- **BTS7960 control header:** `J_BTS_CTRL` is a `2×4` header with `R_IS`/`L_IS` left **NC** and `VCC` tied strictly to **3.3 V**.
- **Shore switch EMI hardening:** all four shore switches (`ESTOP`, `DROP`, `HAUL`, `PAYOUT`) use `10 kΩ` pull-ups to `3V3_SHORE` plus `100 nF` debounce capacitors to `GND_SHORE`.

---

## Bill of Materials

### Showcase Prototype BOM (100% All-New Verified Indian Sourcing)

| Subsystem | Verified Part (Indian SKU / Spec) | Qty | Subtotal (₹) |
| --- | --- | :---: | ---: |
| **Air-Scout Drive** | A2212 1000KV BLDC + SimonK 30A ESC + 1045 Prop Set *(Robu SKU 5923)* | 2 | ₹1,616 |
| **Boat Battery** | Bonka 11.1 V 2200 mAh 3S 35C LiPo *(ElectronicsComp)* | 1 | ₹1,769 |
| **LiPo Charger** | IMAX B3 AC Pro 2S–3S Balance Charger *(Robu SKU 7364)* | 1 | ₹349 |
| **Shore Winch Motor** | Pro-Range 12 V 30 RPM Johnson Grade A *(Robu SKU 19048, 25.9 kg·cm)* | 1 | ₹579 |
| **Winch Driver** | BTS7960 43A Dual H-Bridge *(Robu SKU 456144)* | 1 | ₹297 |
| **Shore 12 V Power** | Enclosed 12 V 5 A 60 W AC-DC Adapter *(Robu SKU 15264)* | 1 | ₹425 |
| **MCUs (Boat + Shore)** | ESP32-WROOM-32 38-Pin DevKit | 2 | ₹910 |
| **Pin-Drop Servo** | MG90S **180° Positional** Metal-Gear Servo *(ElectronicsComp EC-1923)* | 1 | ₹260 |
| **Power Glue & Safety** | LM2596 5 V buck, PS2 joystick, 1000 µF caps, 15 A fuse, XT60s, M5 Nyloc nuts, prop reducer rings, rocker E-stop, wires | 1 lot | ₹400 |
| **Hull, Canopy, Net & Ramp** | 50 mm XPS, laser-cut 3 mm Plywood/Acrylic, vinyl wrap, 0.5 mm PETG canopy, 5 V cyan LEDs, 5 m net, 2 mm PP rope, 20° ramp | 1 lot | ₹1,057 |
| **Shipping + 10% Buffer** | Courier + spare props & minor fasteners | — | ₹766 |
| **All-New Total** | **Twin-Prop Showcase Ceiling: ₹8,500** *(Single-prop lean fallback: ~₹7,715)* | — | **₹8,428** |

*Club-Inventory Offset Note:* Final out-of-pocket spend drops by **₹2,500–₹3,400** when standard lab items (3S LiPo, balance charger, 12 V bench PSU, or spare ESP32s) are borrowed from club stock.

### Scaling Path: Showcase Prototype → Field Prototype → `ShoreLasso Pro`

| Tier | Target Scope | Key Upgrades | Estimated Cost |
| --- | --- | --- | ---: |
| **Showcase Prototype** | 5 m net, calm-water demo & video | Johnson Grade A 30 RPM winch, 3S 2200 mAh LiPo, 12 V 5 A PSU, laser-cut/3D-printed 60 cm Air-Scout | **₹8,428** *(all-new)* |
| **Field Prototype** | 15 m knotless HDPE purse-seine, 20–40 kg wet haul | 12 V automotive worm-gear wiper motor (`15–25 N·m`), 12 V 18 Ah SMF battery, 1.2 m V-funnel dock, 4 m pole 1080p OpenCV webcam, MPU6050/Compass | **₹17,100** (~$201) |
| **ShoreLasso Pro** | Municipal lakes, temple tanks, canals | Molded HDPE hull, 500 kg capstan winch, 30 m boom, FRP ramp, 200 W solar, passive magnetic auto-dock | **₹1.28 Lakh** |

---

## Development Phases & Verification Plan

### Build Phases
1. **Phase 1 — CAD, Schematics & Firmware Simulation:** Complete CAD assembly (hull, +5° pylons, figure-8 shrouds, pin-drop latch, Johnson D-shaft spool, 45° peg), two-sheet EasyEDA/KiCad schematics, and Wokwi firmware simulation (ESP-NOW packet loop, 55% throttle cap, 500 ms failsafe, 20 kHz winch soft-start, and active braking).
2. **Phase 2 — Lab Fabrication & Dry Bench Checks:** Laser-cut deck (`SIL Accucut 1212`), vacuum-form PETG dome (`Mayku FormBox`), 3D-print mounts/shrouds (`Bambu Lab H2S`), assemble 5 m net + 20° ramp, and pass all dry bench checks.
3. **Phase 3 — Calm-Water Validation & Showcase Capture:** Run full encirclement + zero-human-touch winch haul trials, bare Air-Scout Sport Mode sprint run, and Phase B OpenCV vision integration.

### Pre-Pond Dry Bench Checks
1. **Air-Prop Blowback & Failsafe Check:** Verify twin `+5°` A2212 rear-pushers at 40–55% throttle produce zero forward/sideways blowback on empty PET bottles and immediately cut to `1000 µs` on `>500 ms` signal loss or E-Stop.
2. **Drawstring & Ramp Haul Check:** Confirm Stage 1 (Wing B closes flush to pinned Wing A) transitions cleanly into Stage 2 (Wing A slips off the 45° peg and both ends climb the wetted 20° ramp smoothly without tripping 5 A PSU OCP).
3. **Tub Float & Pin-Drop Check:** Confirm total boat weight `~1.4 kg`, draft `<1 cm`, waterproof electronics seal, and clean MG90S pin release under line tension.

---

## Market Scope & Commercial Path (`ShoreLasso Pro`)

- **Addressable Market:** **$370M+ growing to $520M+ (5.1% CAGR)** across Tier-2/3 municipal lakes, temple tanks, urban canals, and eco-resorts.
- **Revenue Streams:**
  1. **RaaS (Robotics-as-a-Service):** ₹20–25k/month municipal and lake-trust cleanup contracts.
  2. **B2G Hardware Sales & AMC:** Smart-city sanitation fleet sales bundled with 15–20% Annual Maintenance Contracts.
  3. **DaaS & ESG/CSR Credits:** Water-quality telemetry mapping and plastic offset credits.

---

## Engineering Design Log & Additive-Only Governance

Full architectural evolution, lab-fabrication rules, BOM audits, and test logs are maintained in:
- [`shorelasso_design_log.md`](./shorelasso_design_log.md) — Complete real-world engineering build log
- [`AGENTS.md`](./AGENTS.md) — Permanent repository governance rules

> **Additive-Only Policy:** Following the clean-slate reset to ShoreLasso, **all updates to `shorelasso_design_log.md` are strictly additive**—prior entries, trade-offs, and test logs are preserved permanently.

---

## The Team

**Soham** · **Prabhnoor** · **Aarushi**  
*Robotics Club, IIT Ropar*