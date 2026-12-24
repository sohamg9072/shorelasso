# ShoreLasso — Real-World Build Design Log

> **Notebook & Repository Rule (Strict Additive-Only Policy):**
> Nothing may be deleted from this `.md` file unless explicitly requested by the user or directly superseded by a confirmed change. *(All prior v1 catamaran, passive net-sock, and two-bot trawler entries were removed per explicit user request during the Dec 24, 2026 clean-slate reset to retain only the locked ShoreLasso mechanism. From this entry forward, the strict Additive-Only Policy holds for all future updates.)*

---

## Entry 1: Locked Architecture — ShoreLasso (Dec 24, 2026)
* **Architecture:** **ShoreLasso** *(formerly LassoBot)* — Rear-Pusher Air-Scout + 15 m Knotless Purse-Seine + Dry Single Shore Winch & 20° Folding Ramp.
* **Core Principle:** Decouple locomotion from trash hauling so the floating robot never carries wet payload. A featherlight (<2.5 kg) air-propelled scout glides over weeds to drape an unloaded 15 m floating purse-seine around surface litter, hands the tow-ring back to shore, and lets a dry shore winch cinch the bottom and haul 20–40 kg of wet debris up a 20° ramp.
* **Execution Order:** Build and bench-test the complete prototype first; scout and select the deployment/test pond **after** fabrication is complete.

### 2. Subsystem Specifications
* **Featherlight Air-Scout (<2.5 kg):**
  * **Hull:** Flat XPS foam/PVC sled (<5 cm draft) with two 3 cm passive rear skegs swept back 45° to resist crosswind drift without snagging weeds.
  * **Propulsion:** 2× stern rear-pusher **A2212 1000KV BLDC motors + 30 A ESCs + 1045 propellers** inside wire safety shrouds, tilted **+5° upward** so prop wash blows strictly aft/upward (prevents empty PET bottle blowback) at 40–55% throttle (~80–110 W).
  * **Release:** Centerline stern bridle with a waterproof **servo pin-drop hook** (aligned with centerline/center of lateral resistance to avoid off-center tow spin).
  * **Avionics & Power:** **ESP32 + MPU6050/magnetometer + 5 V 3 A buck converter** inside an IP65 box, powered by a **3S 2200–3300 mAh LiPo** battery.
* **15 m Knotless Purse-Seine Boom:**
  * **Mesh:** 15 mm knotless HDPE fishing net (cuts hydrodynamic drag by 15–25% vs. knotted mesh).
  * **Top Float-Line:** 3 mm braided floating polypropylene rope threaded through sliced pool-noodle/EPE foam cylinders (5–8 cm freeboard).
  * **Skirt & Bottom Cinch:** **25–35 cm** submerged skirt depth; lightly weighted bottom lead-line with plastic purse rings every ~1.5 m and a secondary 3 mm floating PP **bottom cinch line** routed back to shore.
* **Dry Shore Station:**
  * **Winch:** Single heavy **12 V automotive worm-gear wiper motor** (15–25 N·m, self-locking) driving an 8 cm PVC spool via a **BTS7960 43 A H-bridge**, powered by a **12 V 20 A SMPS** or **12 V 18 Ah SMF battery**.
  * **Ramp & Dock:** 1.5–2 m wide folding 20° frame of 32 mm PVC pipes wrapped in slick HDPE tarpaulin (snap 3–4 free-spinning PVC rollers onto the lower lip if ramp pull exceeds 18 kgf), paired with a **1.2 m floating PVC V-funnel** dock at the ramp mouth.
* **Staged Control & Guidance:**
  * **Phase A (Manual First):** Second ESP32 + thumb joystick (or laptop) over **ESP-NOW** (<5 ms latency, 100–200 m range).
  * **Phase B (Shore-Pole Autonomy):** 4 m telescoping pole + 1080p USB webcam angled 30°–45° downward + laptop OpenCV planar homography streaming `(forward, yaw)` setpoints to the scout over ESP-NOW.

### 3. Prototype Bill of Materials (Target: ₹17,100 | Commercial Scale: ShoreLasso Pro ₹1.28L)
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

### 4. Build-First Testing & Post-Build Pond Selection Plan
* **Pre-Pond Bench Checks (During Fabrication):**
  * **Air-Prop Blowback & Thrust Check:** Bench-test twin A2212 rear-pushers tilted +5° upward at 40–55% throttle beside empty PET bottles on a smooth floor/tub to confirm zero forward/sideways blowback and verify differential steering + ESP-NOW failsafe cutoffs.
  * **Dry Winch & Ramp Pull Check:** Test the 12 V wiper-motor winch hauling a 15–20 kg weighted sack up the wetted 20° PVC/tarp ramp at 0.25–0.35 m/s; verify peak spring-scale pull stays ≤15 kgf (add lower-lip PVC rollers if >18 kgf).
  * **Tub Float & Pin-Drop Check:** Confirm air-scout total weight stays <2.5 kg, draft <5 cm, IP65 box seals hold, and servo pin-drop releases cleanly under line tension.
* **Post-Build Pond Search Criteria (After Prototype Completion):**
  * **Bank Geometry:** Only **one** clear, gently sloped 3–4 m shore edge needed (for winch, ramp, and 4 m camera pole); opposite bank can be irregular or distant.
  * **Water Conditions:** Sheltered, calm water with at least **0.5 m depth** across a ~20 m × 20 m open pocket so the 25–35 cm net skirt clears the bottom cleanly.
  * **First Water Validation:** Verify zero bottle escape under the 25–35 cm skirt at 0.25–0.35 m/s haul speed and complete a full manual encirclement + winch dump in under 4 minutes before enabling Phase B OpenCV autonomy.
