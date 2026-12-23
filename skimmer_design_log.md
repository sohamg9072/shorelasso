# Autonomous Aquatic Skimmer — Real-World Build Design Log

> **Notebook Rule (Additive-Only Policy):**
> Nothing may be deleted from this `.md` file unless explicitly requested by the user or directly superseded by a confirmed change. All updates must be additive so design history, rationale, and rejected/alternative concepts are never lost.

---

## Baseline Reference (Pitch Deck v1)
* **Architecture:** Single catamaran surface vessel with twin PVC pontoons, side-mounted paddle wheels, submerged stainless steel mesh bin (5–10 cm below waterline), and top-hinged acrylic one-way flap.
* **Core Electronics:** ESP32 Dev Board, 2× JGB37-520 12V 66 RPM gear motors, 2× BTS7960 43A H-bridge drivers, 2× JSN-SR04T waterproof ultrasonic sensors, Ublox NEO-6M GPS + compass/IMU, 12.8V LiFePO4 battery pack, IP67 enclosure with PG9 glands and kill switch.
* **Pitch BOM Target:** ₹8,054 autonomous prototype (~₹14,350 with optional FlySky FS-i6X RC manual override).
* **Key Transition Gaps Identified for Real Build:**
  * JGB37-520 motors are not waterproof and have limited torque against wind/weeds; require shaft sealing or higher-torque sealed upgrades.
  * Missing supporting hardware in BOM: 5V buck converter for ESP32/sensors, LiFePO4 charger/BMS, inline fuses, shaft couplers, paddle fabrication, marine sealant, stainless fasteners.
  * JSN-SR04T ~20–25 cm blind zone makes it unreliable for close-range bin-full sensing (mechanical switch or break-beam preferred).
  * Dedicated magnetometer/IMU needed alongside NEO-6M GPS, mounted away from motor power wires.
  * Manual override strongly recommended for initial pond testing.

---

## Entry 1: Collection Mechanism Revision — Plastic Rods + Net (Replacing Steel Cage)
* **Goal:** Eliminate the heavy, awkward-to-empty stainless steel mesh cage and shift structural weight to a lighter, more functional collection system.
* **Concepts Considered:**
  1. **Expandable Steel Enclosure + Inner Net:** Captures plastic bottles in a net inside an expanding steel frame. *Status: Deprioritized* — submerged sliding joints/hinges risk rusting, grit jamming, and weed entanglement.
  2. **Steel-Free Actuated Plastic Rods + Net:** Remove steel entirely; use two plastic rods binding a net that drop down into the water on demand to open the net and capture bottles. *Trade-off:* Adds a waterproof servo/actuator, power draw, and requires a reliable bottle-detection trigger (ultrasonics alone cannot distinguish bottles from waves/weeds).
  3. **Recommended v1 Hybrid — Fixed PVC Structural Bridge + Removable Passive Net Sock:**
     * **Hull Rigidity:** Replace the steel box's structural role with two rigid above-water crossbars (25 mm PVC pipe or lightweight aluminum angle) connecting the twin PVC pontoons so paddle-wheel torque does not twist the hull. Mount the IP67 electronics box on this upper bridge.
     * **Net Support Frame:** Hang two fixed vertical PVC or fiberglass rods 10–15 cm below the waterline with a lightly weighted bottom bar (sand/gravel-filled PVC pipe) to keep a tapered HDPE/nylon net (1–2 cm mesh) continuously open passively—preserving the zero-auxiliary-motor advantage.
     * **Backflow Prevention:** Stitch a passive inner funnel throat (fyke-net style) inside the net mouth so forward flow pushes bottles in and slack water lets the throat collapse shut.
     * **Unloading:** Attach the net via quick-release carabiner clips or Velcro straps with a top drawstring so the full net detaches cleanly at shore for dumping.

---

## Entry 2: Emergency Safety Feature — Recovery Rope (Tether)
* **Goal:** Guarantee vessel survival and shore retrieval during early water trials if battery dies, BMS trips, wiring fails, or control link drops (accepting reduced operating range while tethered).
* **Implementation Spec:**
  * **Line Type:** 2–3 mm braided floating polypropylene twine (or heavy 50 lb monofilament) so the line floats and does not sink, absorb water, or snag on pond bottoms.
  * **Shore Management:** 30–50 m spooled on a free-spinning shore reel (kite reel / *charkhi* or fishing spool) to feed slack without pulling against the motors.
  * **Attachment Point:** High, top-center of the rear crossbar (stern) using a stainless eye-bolt and detachable snap-hook—keeping the rope clear of the front intake and away from the side paddle wheels.
  * **Operational Plan:** Run tethered for Phase 1 validation; detach once manual override and low-voltage cutoffs are proven reliable.

---

## Entry 3: Phase 2 Scaling Mechanism — Two-Bot Cooperative Trawler (Pair-Trawling)
* **Roadmap Decision:** Confirmed as **Phase 2 architecture**. Build proceeds with **Phase 1 Single-Bot v1** first, engineered to be directly compatible with cloning and pairing in Phase 2.
* **Core Concept:** Deploy two autonomous vessels with a wide shared net suspended between them, expanding sweep width from ~0.4–0.5 m (single bot) to 2–5 m per pass (5–10× area coverage).
* **Proposed Per-Bot Actuation & Trade-Offs:**
  * *Proposed Setup:* One large primary motor for forward thrust + one small motor for directional/lateral movement + one servo to lower/raise the shared net into or above the water.
  * *Hydrodynamic Risk ("Zipper Effect"):* Water drag bows the shared net into a U-shape, pulling both bots inward toward each other. A small lateral motor may struggle to counter full-net inward tension; retaining **twin differential paddle wheels** allows each bot to hold an outward yaw angle (10°–15° crabbing) naturally, or requires a strong rudder paired with main thrust.
  * *Servo Sizing:* Lifting a wet, bottle-filled net against drag exceeds standard hobby servo torque; requires a waterproof high-torque winch servo (25–35 kg·cm) or a buoyant top float-line where the servo only drops/cinches a weighted lower lip.
* **2D Localization (X, Y, Heading $\theta$) & Inter-Bot Communication:**
  * *Communication:* Use built-in **ESP-NOW** on ESP32 for router-free, peer-to-peer bot synchronization (<5 ms latency, 100–200 m over open water, zero extra hardware).
  * *AprilTags (User Proposal):* Strong option for controlled pool/pond demos using an overhead/shore camera tracking top-mounted tags. For open-water bot-to-bot side-facing tags, requires onboard vision compute (e.g., Raspberry Pi Zero 2W or OpenMV) and mitigation for water-ripple pitch/roll and sunlight glare.
  * *Outdoor Localization Alternatives:* Ultra-Wideband (**UWB / DW1000 / ESP32-UWB**) for 10–20 cm inter-bot distance accuracy immune to glare/waves, fused with synchronized compass headings over ESP-NOW; or a minimalist taut top float-line + matched compass PID.

---

## Entry 4: Phase 1 Single-Bot v1 — "Phase-2-Ready" Design Modifications
* **Goal:** Incorporate low-cost mechanical, electrical, and firmware provisions into Single-Bot v1 now so it can seamlessly convert into Bot #1 of a Two-Bot Cooperative Trawler later without major rebuilds.
* **1. Mechanical & Hull Provisions:**
  * **Quick-Detach Center Net:** Keep the Phase 1 plastic-rod + net assembly 100% removable via clips/pins so Bot #1 can shed its center sock and convert into a Phase 2 side tug in seconds.
  * **Side Tow Hardpoints (Near Center of Lateral Resistance):** Install reinforced stainless eye-bolts on the inner side of the PVC crossbar bridge—positioned near the longitudinal center of gravity (not at the bow tip or stern edge) so lateral net drag does not violently spin the vessel off course.
  * **Elevated Sensor / Tag Mast Socket:** Add a vertical 20 mm PVC T-fitting on top of the upper bridge to mount a removable mast for a future **AprilTag plate**, **UWB antenna**, and elevated compass/GPS clear of splash and motor EMI.
  * **Deck Pad for Future Servo:** Leave flat clearance on the rear crossbar bridge to bolt on a future waterproof winch servo if actuated net depth control is added.
* **2. Power, Propulsion & Enclosure Provisions:**
  * **Retain BTS7960 43A Drivers:** Keep the over-spec'd 43A H-bridges in v1 so upgrading to higher-torque 12V sealed gear motors for heavy Phase 2 net drag requires zero driver changes.
  * **Oversized 5V Buck Converter & Spare 12V Tap:** Use a **5V 3A–5A buck converter** (instead of a 1A regulator) and add an unused fused 12V output connector (XT30) inside the IP67 box to power a future companion computer (RPi Zero 2W / OpenMV), UWB module, or high-torque servo.
  * **Spare Waterproof Cable Glands:** Install 1–2 extra **PG9 waterproof glands** sealed with removable blind plugs in the IP67 box now so future Phase 2 cables don't require re-drilling or breaking seals.
* **3. Electronics & Firmware Provisions:**
  * **Modular Breakout & Reserved Pins:** Mount the ESP32 on a screw-terminal breakout or socketed perfboard with reserved, labeled headers for: **SPI** (future UWB), **1× UART** (future vision/AprilTag companion), and **1× PWM** (future net servo).
  * **Elevated Compass / IMU Priority:** Invest in a reliable compass/IMU mounted high on the mast from Day 1—accurate heading hold is helpful in Phase 1 and mission-critical for parallel formation keeping in Phase 2.
  * **Swarm-Ready Firmware Structure:** Abstract propulsion behind a clean `setMotion(forward, yaw)` API and build an **ESP-NOW telemetry/command bus** into v1 (initially used for shore E-stop and telemetry) so Phase 2 bot-to-bot coordination plugs directly into the existing control loop.
