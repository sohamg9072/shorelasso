# ⛵ ShoreLasso

*Decoupled Air-Scout & Dry Shore-Winch Purse-Seine System for Low-Cost Inland Waterway Plastic Removal*

- **Zero Wet Payload on Water:** Featherlight (<2.5 kg) air-scout never carries trash; dry shore winch hauls 20–40 kg
- **100% Weed & Bag Immune:** Zero submerged propellers or conveyors (<5 cm draft skims over water hyacinth)
- **Prototype Cost:** ₹17,100 (~$201 USD) DIY | Scales commercially to **ShoreLasso Pro** at ₹1.28 Lakh
- **Zero Human Wading:** 20° folding beaching ramp dumps directly onto shore; built-in tether fail-safe recovery

## Pitch Deck & Presentation

<!-- TODO: Insert link or relative path to the ShoreLasso Pitch Deck PDF / Canva Deck below -->
> 📄 **ShoreLasso Pitch Deck:** [Insert Pitch Deck PDF / Slide Link Here](INSERT_DECK_LINK_OR_PATH_HERE)

## The Problem

- **Global & Inland Floating Plastic Crisis:** 11–20M metric tons of plastic enter aquatic ecosystems yearly (80%+ via runoff and inland rivers); only ~1% stays afloat while 90%+ bio-fouls and sinks; 100,000+ marine mammals and 1M+ seabirds are killed annually.
- **Hazardous Manual Cleanup:** Crewed diesel cleanup boats cost ₹1–1.2 lakh/month in labor and fuel, while manual removal exposes workers to pathogen-filled water, toxic runoff, and sharp submerged debris.
- **Why Conventional Skimmer Boats Fail:**
  - *Submerged Propeller Fouling:* Screw thrusters tangle in fishing lines, polythene bags, and weeds within hours.
  - *Payload & Conveyor Drag:* Carrying wet plastic and running motorized conveyors drains small batteries in <2 hours and risks capsizing.
  - *Capital Barrier:* Commercial autonomous skimmers (WasteShark, Clearbot) cost $10,000–$35,000+, pricing out Tier-2/3 municipal lakes, temple tanks, and local water boards.

## The ShoreLasso Solution (Architectural Inversion)

**Core Principle:** Decouple locomotion from trash hauling so the floating robot never carries wet payload. A featherlight air-propelled scout glides over weeds to drape an unloaded 15 m floating purse-seine around surface litter, hands the tow-ring back to shore, and lets a dry shore winch cinch the bottom and haul wet debris up a 20° ramp.

```mermaid
flowchart LR
    A["Shore Vision / Manual Controller<br/>(ESP-NOW)"] --> B["Featherlight Air-Scout<br/>(&lt;2.5 kg, +5° rear-pusher BLDCs)"]
    B --> C["Deploys 15 m Knotless<br/>Purse-Seine"]
    C --> D["1.2 m PVC V-Funnel Dock<br/>+ Pin-Drop Release"]
    D --> E["Dry 12 V Worm-Gear Shore Winch<br/>+ Bottom Cinch Line"]
    E --> F["20° Folding PVC/HDPE Tarp Ramp<br/>(20–40 kg Zero-Wading Dump)"]
```

### 4-Step Operating Cycle

1. **Shore Setup & Targeting:** Anchor one end of the 15 m purse-seine beside the folding 20° ramp; steer manually over ESP-NOW (Phase A) or via 4 m pole 1080p webcam + OpenCV planar homography (Phase B).
2. **Weed-Immune Encirclement:** Air-scout (<5 cm draft, props tilted +5° upward so wash blows strictly aft/upward without blowing empty PET bottles away) sweeps an unloaded U-loop around floating litter.
3. **Shore Handoff & Bottom Cinching:** Scout enters the 1.2 m floating PVC V-funnel dock, triggers its waterproof servo pin-drop hook to hand the tow-ring to the shore winch, and the bottom purse/cinch line closes the lower net skirt so bottles cannot duck under.
4. **Dry-Shore Heavy Haul & Dump:** Self-locking 12 V worm-gear wiper winch reels at 0.25–0.35 m/s, pulling 20–40 kg of wet plastic and weeds straight up the wetted 20° ramp in under 4 minutes. If the scout ever loses power or comms mid-pond, the attached floating net line acts as an automatic shore recovery tether.

## Subsystem Architecture Summary

### Featherlight Air-Scout (<2.5 kg)
Flat XPS foam/PVC sled (<5 cm draft) with two 3 cm passive rear skegs swept back 45°; 2× stern rear-pusher A2212 1000KV BLDC motors + 30 A ESCs + 1045 propellers in wire safety shrouds, tilted +5° upward (40–55% throttle, ~80–110 W); centerline stern bridle with waterproof servo pin-drop hook aligned with centerline/center of lateral resistance; ESP32 + MPU6050/magnetometer + 5 V 3 A buck converter in an IP65 box, powered by a 3S 2200–3300 mAh LiPo.

### 15 m Knotless Purse-Seine Boom
15 mm knotless HDPE fishing net (15–25% lower hydrodynamic drag vs. knotted mesh); 3 mm braided floating polypropylene rope top float-line threaded through sliced pool-noodle/EPE foam cylinders (5–8 cm freeboard); 25–35 cm submerged skirt; lightly weighted bottom lead-line with plastic purse rings every ~1.5 m and a secondary 3 mm floating PP bottom cinch line routed back to shore.

### Dry Shore Station
Single heavy 12 V automotive worm-gear wiper motor (15–25 N·m, self-locking) driving an 8 cm PVC spool via a BTS7960 43 A H-bridge, powered by a 12 V 20 A SMPS or 12 V 18 Ah SMF battery; 1.5–2 m wide folding 20° frame of 32 mm PVC pipes wrapped in slick HDPE tarpaulin (optional 3–4 free-spinning lower-lip PVC rollers if ramp pull exceeds 18 kgf), paired with a 1.2 m floating PVC V-funnel dock at the ramp mouth.

### Staged Control & Guidance
- **Phase A (Manual First):** Second ESP32 + thumb joystick (or laptop) over ESP-NOW (<5 ms latency, 100–200 m range).
- **Phase B (Shore-Pole Autonomy):** 4 m telescoping pole + 1080p USB webcam angled 30°–45° downward + laptop OpenCV planar homography streaming `(forward, yaw)` setpoints to the scout over ESP-NOW.

## Prototype Bill of Materials (₹17,100 DIY | ₹1.28L Commercial Scale)

| Subsystem | Components (Indian OTS Sourcing) | Qty | Subtotal (₹) |
| --- | --- | :---: | ---: |
| **Air-Scout Propulsion** | A2212 1000KV BLDC + 30 A ESC + 1045 Prop + wire guards | 2 | ₹1,600 |
| **Air-Scout Avionics** | ESP32 + MPU6050/Compass + 5 V 3 A Buck Converter | 1 | ₹850 |
| **Air-Scout Power** | 3S 2200–3300 mAh LiPo + Balance Charger | 1 | ₹2,400 |
| **Air-Scout Hull & Release** | XPS Foam/PVC sled + safety shrouds + waterproof servo pin-drop hook | 1 | ₹1,850 |
| **Dry Shore Winch & Power** | Heavy 12 V worm-gear wiper motor + BTS7960 driver + 12 V 20 A SMPS / 18 Ah SMF battery | 1 | ₹3,700 |
| **Purse-Seine & Ramp** | 15 m knotless HDPE net + foam floats + folding 20° PVC/tarp ramp + 80 m floating PP rope | 1 | ₹3,400 |
| **Shore Guidance** | 4 m telescoping pole + 1080p USB webcam | 1 | ₹1,800 |
| **Waterproofing & Misc.** | IP65 box, connectors, fuses, sealant, stainless fasteners (~10% buffer) | 1 | ₹1,500 |
| **Total Prototype Cost** | — | — | **₹17,100** |

## Build-First Workflow & Post-Build Pond Validation

The team follows a **build-first, bench-test-first** approach before scouting a deployment pond.

### Pre-Pond Bench Checks
1. **Air-Prop Blowback & Thrust Check:** Bench-test twin A2212 rear-pushers tilted +5° upward at 40–55% throttle beside empty PET bottles on a smooth floor/tub to confirm zero forward/sideways blowback and verify differential steering + ESP-NOW failsafe cutoffs.
2. **Dry Winch & Ramp Pull Check:** Test the 12 V wiper-motor winch hauling a 15–20 kg weighted sack up the wetted 20° PVC/tarp ramp at 0.25–0.35 m/s; verify peak spring-scale pull stays ≤15 kgf (add lower-lip PVC rollers if >18 kgf).
3. **Tub Float & Pin-Drop Check:** Confirm air-scout total weight stays <2.5 kg, draft <5 cm, IP65 box seals hold, and servo pin-drop releases cleanly under line tension.

### Post-Build Pond Criteria
- **Bank Geometry:** One clear, gently sloped 3–4 m shore bank for the winch, ramp, and 4 m camera pole.
- **Water Conditions:** Sheltered, calm water with at least 0.5 m depth across a ~20 m × 20 m open pocket so the 25–35 cm net skirt clears the bottom cleanly.
- **First Water Validation:** Verify zero bottle escape under the 25–35 cm skirt at 0.25–0.35 m/s haul speed and complete a full manual encirclement + winch dump in under 4 minutes before enabling Phase B OpenCV autonomy.

## Market Scope & Commercial Path (`ShoreLasso Pro`)

- **Addressable Market:** $370M (2025) → $520M+ by 2032 (5.1% CAGR), targeting Tier-2/3 municipal lakes, temple tanks, canals, and eco-resorts.
- **Revenue Streams:**
  - **RaaS:** ₹20–25k/month municipal contracts.
  - **B2G Hardware Sales & 15–20% AMC.**
  - **DaaS / ESG-CSR Plastic Offset Credits.**

## Engineering Design Log & Additive-Only Governance

- [ShoreLasso Design Log](./shorelasso_design_log.md)
- [Repository Rules — AGENTS.md](./AGENTS.md)

Following the Dec 24, 2026 clean-slate reset to ShoreLasso, **all future updates to `shorelasso_design_log.md` are strictly additive (no deletions)**. Prior entries, decision rationale, dates, and specifications must be preserved intact.

## The Team

Soham, Prabhnoor, Aarushi
