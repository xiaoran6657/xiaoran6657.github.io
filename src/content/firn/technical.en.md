<h3 id="firn-architecture">Architecture and data flow</h3>

Firn uses separate data paths for airborne flakes and the snow cover. The Win64 / DX12 greybox provides a roof, ramp, sheltered ground and walkable trail as controlled cases. C++ advances the snow cover at fixed steps, Niagara draws falling flakes, and materials consume completed surface snapshots. Visual comparisons can change particle density or near geometry while comparing against the same cell measurements.

- **Inputs and diagnostics.** The F7 Slate panel changes snowfall, deposition, simulation speed, heat and display settings. Walking and the controlled foot model share a contact path that samples support height and submits a step-targeted event. F6 reports frame, step and texture-submission statistics.
- **State and queries.** Each receiver owns a CPU grid with snow mass, vertical depth and optional thermal state. Physical height queries use the receiver's collision body and the last completed step's depth.
- **Display and reproduction.** The display bridge publishes textures keyed by receiver, generation and step. Materials determine coverage, displacement and wet appearance. The recorder stores applied events, state and height samples for replay from a common initial condition.

**Source** · [World subsystem][subsystem] · [Fixed-step simulation][simulation] · [Slate panels][panels]

<h3 id="firn-snow-field">Receiving surfaces, shelter and snow mass</h3>

**Resolve the support before accumulating snow.** Each receiver binds a static collision component to a world XY grid. At build time it traces downward at each cell centre to find the top of the component and record its elevation. A second downward trace from above checks static shelter while ignoring the receiver itself. A blocker above the support sets exposure to zero. Roof and ground grids can share XY coordinates at different support heights. Initialization rejects overlapping grids on the same support. Retention is a receiver parameter, and depth on the ramp uses the same vertical convention as the level surfaces.

| Cell quantity | Unit | Meaning |
| --- | --- | --- |
| Substrate elevation z₀ | m | Support position along world Z |
| Snow mass m | kg/m² | Solid mass per projected horizontal area |
| Snow depth h | m | Vertical thickness above the substrate |
| Mean density ρ = m / h | kg/m³ | Effective density in a nonempty cell |
| Retention r and exposure e | 0–1 | Deposition gains. Static shelter in the greybox sets e to 0 or 1. |

A millimetre of snow water equivalent (SWE) is one kilogram of water per square metre of horizontal area. Each enabled deposition step converts snowfall S from an hourly rate to a flux per second and applies r and e. Added thickness uses fresh-snow density ρₙ. Average density is derived from the new total mass and thickness.

> **Deposition.** Δm = (S / 3600) × Δt × r × e, and Δh = Δm / ρₙ. At 1 mm SWE/h, r = e = 1 and ρₙ = 100 kg/m³, one hour adds 1 kg/m² and 10 mm depth. A sheltered cell with e = 0 receives zero.

**In-engine comparison.** In the R4 playthrough, Roof [1, 3] received 12 mm SWE/h at 60× simulation speed. Deposition started on step 3096. Measurements on steps 21475 and 31674 followed 18,380 and 28,579 deposition steps, respectively. At 0.1 s per step and 100 kg/m³ fresh-snow density, the calculated depths are 61.27 and 95.26 mm. [See the snowfall comparison](#snowfall).

**Source** · [Receiver construction and support][receiver] · [Deposition operator][field-deposition]

<h3 id="firn-clock">Fixed steps, control events and recording</h3>

**A physical step is 0.1 s.** Real frame time is scaled by the current rate, added to the simulation backlog and rounded to nanoseconds with the leftover fraction preserved. A frame can execute up to 20 complete physical steps. Time is deducted after a step succeeds. At 60×, a steady 30 FPS frame adds about 2 s of simulated time and requires 20 steps. A slow frame can leave steps to catch up on frames with spare capacity. Pause freezes accumulation and execution. Rate changes apply to newly added time.

**Within a step, parameter changes precede deposition, compaction and the thermal update.** Snowfall and heat changes enter the parameter queue, while contacts have their own queue. The step resolves effective parameters before deposition, so contacts see fresh snow from that same step. All receivers must finish validation before the staged grids replace the current state and the step advances. A failed step leaves queries on the previous committed state, with the backlog and events available for retry. Recording keeps both submission sequence and application order, so a contact submitted first can take effect after snowfall and heat changes scheduled for the same step.

**Reset and recording each have a boundary.** Reset starts a new generation and rejects stale requests. Duplicate event IDs within a generation and new contacts submitted while paused are rejected. If recording stops with queued contacts, export waits until the final queued contact step completes, allowing both pre-contact and post-contact height samples to be included. With only pending parameter changes, export uses the current completed step and leaves those changes queued. Selecting a scene preset or resetting during a recording offers save, discard or cancel. Heatmap, visible snowfall and wet appearance provide alternate views of the state.

**Replay reconstructs applied steps.** A v3 recording contains initial receivers, seed, control and thermal settings, the target step, applied events and height samples. Raw replay validates the submitted commands and exports resolved events. Resolved replay advances them at their recorded steps. Outputs can be compared at equal physical steps across two presentation schedules.

**Source** · [Frame backlog and step commit][simulation-step] · [Recording export][recording] · [Recording stop boundary][subsystem-stop]

<h3 id="firn-footprint-model">Footprints, compaction and sole alignment</h3>

**Contact starts at the struck support.** Walking uses collision and foot probes. A controlled foot model produces repeatable single stamps. The hit component selects the receiver, then world XY locates the cell. The physical sole position uses the actual substrate elevation at that XY plus CPU snow depth. On ramps, the current model aligns the centre of the sole vertically.

**A stamp is an oriented rectangle in XY.** The test foot has half-extents of 0.12 m and 0.05 m. The rectangle's bounds limit the cells to inspect. A separating-axis test then requires positive-area overlap, so edge-only and corner-only hits are skipped. Each cell with positive-area overlap receives the whole-cell compaction rule. The target thickness and the density cap limit how much the depth can shrink, while mass stays fixed. Empty cells and those already at the density cap are skipped.

> **Depth floor.** h′ = max(target thickness, m / maximum density). Write h′ only if it is below h. In the M4 same-cell playthrough, 1 kg/m² of snow went from 10 to 5 mm, raising average density from 100 to 200 kg/m³ with zero mass change.

**Physical compaction and visual detail have separate fields.** The physical change is in h. The display snapshot can carry a signed imprint offset. The default depth guard floors the sampled offset at −h so displacement cannot bury the snow surface in its substrate. Physical height remains z₀ + h. Rendering also includes the visual offset and distance fade, which can yield a small difference between the queried sole height and the visible imprint. [See the WPO comparison](#footprints).

**Source** · [Contact and sole query][contact] · [Overlap and compaction][field-foot] · [Displacement and normals][foot-material]

<h3 id="firn-melt-model">Local melting, cold content and conservation</h3>

**Heat is evaluated at the cell centre.** A thermal receiver supports a constant net flux or a radial source for a specified receiver. An enabled radial source with a positive peak uses q = qₚ × max(0, 1 − d / R) in its selected receiver. A thermal receiver uses its configured constant net flux whenever no radial source applies. Here qₚ is the centre peak, d is the XY distance from source to cell centre, and R is the radius. The contribution reaches zero at the boundary. Heat and deposition changes take effect on fixed steps. The M4 same-cell playthrough used 334 W/m². The accelerated fixture in the video uses 3340 W/m².

**Warm the snow before spending energy on fusion.** Cold content C tracks the energy needed to warm the cell to 0 °C in J/m². Firn uses 2100 J/(kg·K) to convert fresh snow below zero to added cold content. Let C* be cold content after adding this step’s fresh snow, E = q × Δt − C* the energy balance after cold content, and L = 334,000 J/kg the latent heat of fusion. A cell with snow updates to C′ = max(0, −E), with step outflow Δmₒᵤₜ = min(pre-melt solid mass, max(0, E) / L). Partial melting uses pre-melt density to recalculate depth from the remaining mass.

> **One cell at 0 °C.** A 334 W/m² flux acting for 0.1 s supplies 33.4 J/m² and melts 0.0001 kg/m² if enough snow is present. The step ledger compares starting solid mass plus deposition during the window with remaining solid mass plus outflow during that window. Window outflow is current cumulative outflow minus its value at the start.

**Melt-out clears old imprints.** Solid mass and depth reach zero, and cumulative outflow stays in the generation's ledger. The completed step publishes the melted cell indices, letting the display bridge clear their imprint offsets. Fresh snow therefore starts with a clean surface even when melt-out and renewed deposition occur in one render frame. In the M4 user playthrough, the same cell reached 15.90 mm after heat was disabled and deposition resumed, with cumulative outflow holding at 1 kg/m². [See the same-cell images](#melting).

**Source** · [Radial heat source][radial] · [Thermal operator][field-thermal] · [Melt preset][snow-scene] · [Melt-out notification][melt-clear] · [Clear old imprints][clear-detail]

<h3 id="firn-rendering">Niagara, display textures and materials</h3>

**Airborne particles.** GPU sprites spawn near the observer and combine fall speed with wind. Distance and lifetime control opacity. Each update tests the segment between the previous and new particle positions against the sheltered column. An intersection culls the particle, including a crossing within one frame. The emitter uses a fixed allocation of 3,072 particles and a spawn cap of 96 per frame. The base rate of 840 particles/s is scaled by density and zone fade. Zone fade is driven by the 3D distance from the view to the scene’s floor origin. It starts at 24 m, deactivates at 30 m and resumes inside 28 m. Individual particle opacity has its own near and far fades relative to the view. The ground uses the physical precipitation, retention and exposure of each receiver.

**A linear half-float texture feeds each receiver's materials.** RGBA16F uses nearest sampling and disabled sRGB conversion, at eight bytes per cell. Publishing checks receiver layout, generation and increasing step numbers. Materials compute UVs from world XY and receiver bounds. The current path submits the newest full-region snapshot. A W × H grid contributes 8 × W × H bytes of texel data per submission.

| Channel | Value | Material use |
| --- | --- | --- |
| R | Vertical depth, m | Heatmap, coverage and surface reconstruction |
| G | CPU snow-present bit, 0 or 1 | Preserves presence even if a tiny positive depth rounds to zero in half precision |
| B | Signed visual offset, m | Fine displacement and imprint slope. It is zero for an empty cell. |
| A | Wetness, 0–1 | On remaining snow, divides this step's meltwater flux by 0.001 kg/(m²·s) and clamps it for wet shading |

**Near geometry and distant shading.** Dry coverage uses G and R to transition from substrate to full snow, with 4 cm as the default full-cover depth. Footprint material samples four neighbouring texels to reconstruct a smooth height and gradient from depth and visual offset. A subdivided mesh uses full world-Z displacement inside 3 m and fades it to zero from 3 to 5.5 m. Farther away, the same field gradient perturbs the underlying normal and retains imprint colour cues. Wetness changes the colour and roughness blend while conservation stays on the CPU.

**Source** · [Zone activation and fade][snowfall-refresh] · [Niagara modules][particles] · [RGBA encoding and upload][texture] · [Coverage material][dry-material] · [Footprint and wet material][foot-material]

<h3 id="firn-verification">Verification, reproduction and measurements</h3>

Analytical fixtures check individual operators. The greybox connects input, simulation, display and replay. R4 acceptance combines editor tests, the frozen Win64 / DX12 package regressions, and the user playthrough. The public MIT source preview used a separate clean build with ten NullRHI tests, DX12 PIE, greybox capture, and the v3 example.

| Check | R4 observation | What was compared |
| --- | --- | --- |
| Function and rendering | 34 named NullRHI tests, one DX12 PIE test, and nine in-package functional checks passed | Deposition, footprints and near/far WPO, melt, recording and Slate. Render views use fixed cameras or a saved motion path. |
| Recording and replay | Six outputs for each of three v3 recordings matched the originals byte for byte at 30 and 60 FPS | Initial and final states, step records, applied and resolved events, and sole height samples at matching steps. |
| Mass ledger | 77 receiver-step entries with a maximum residual of 4.14 × 10⁻¹⁵ kg | Cell masses are scaled by horizontal area and reconciled with deposited mass, remaining solid mass and outflow. |
| User playthrough | Accepted on the same package | The session covered deposition, heatmap, footsteps and melt-out. An R4 in-package regression covered reaccumulation. |

**Performance conditions.** Radeon RX 9070 with Adrenalin 26.11.2, a 1920×1080 window, High quality, TSR (AA method 4), and a 100% render screen percentage. VSync and the frame rate cap were disabled. Each run warmed up for at least five seconds, then sampled for at least ten. Snowfall and the fixed-step clock were active. Each run advanced 100 or 101 steps and submitted a total of 1,740,800–1,758,208 bytes of snow texels during the sample window.

| Camera | Run 1 p95 | Run 2 p95 | Run 3 p95 |
| --- | --- | --- | --- |
| Stationary | 5.70 ms | 6.33 ms | 6.69 ms |
| Crossing the eaves | 7.63 ms | 6.48 ms | 6.69 ms |

Each p95 comes from linear interpolation over the run’s sorted **whole-frame wall-clock** samples. All six runs met the 16.67 ms greybox budget. The captures include GPU Graphics frames and named Niagara and VSM events. Isolated Lumen GPU timing, independent R4 review and narrow-window retesting with a physical mouse were not run.

**Reproduce the checks.** Build with UE 5.8.4 as shown in Quickstart, then open FirnGraybox. The Firn.ps1 SnowScene command produces four fixed-camera images and equal-step CPU curves for three particle conditions. The verification note provides the M4HeatRaw.json Raw and Resolved 30/60 FPS commands and a checksum comparison of all six outputs.

**Public references** · [Quickstart][quickstart] · [Public showcase and performance summary][showcase] · [Source preview verification][verification] · [Build and validation scripts][scripts]

<h3 id="firn-limits">Scope and tradeoffs</h3>

- **Physical model.** Cell mass and depth yield mean density, and thermal receivers also store cold content. These quantities support controlled greybox comparisons of deposition, compaction and net heat input. Outflow belongs to a local mass ledger. Runoff, pooling, refreezing and layered snow call for a larger model.
- **Scene scale.** Static receivers and eaves make support and shelter reproducible. Moving supports, dynamic shelter and large worlds would require receiver updates, tiling and a different upload strategy. Each full snapshot scales with the region's cell count.
- **Rendering and performance.** Near geometry, shadows and far-field normals prioritise readable footprints in the greybox. Other hardware, resolutions and scenes call for separate measurements.
- **Contributions.** The owner made experience decisions and accepted the build through playtesting. Agents assisted implementation, validation and documentation. [License scope and attribution][notice]

[subsystem]: https://github.com/xiaoran6657/Firn/blob/03dd6bfb305c00199ce32ccb1bd72999dfbfb71d/Source/Firn/FirnSnowSubsystem.cpp
[simulation]: https://github.com/xiaoran6657/Firn/blob/03dd6bfb305c00199ce32ccb1bd72999dfbfb71d/Source/Firn/FirnSnowSimulation.cpp
[panels]: https://github.com/xiaoran6657/Firn/blob/03dd6bfb305c00199ce32ccb1bd72999dfbfb71d/Source/Firn/FirnRuntimePanels.cpp
[receiver]: https://github.com/xiaoran6657/Firn/blob/03dd6bfb305c00199ce32ccb1bd72999dfbfb71d/Source/Firn/FirnSnowReceiver.cpp#L54
[field-deposition]: https://github.com/xiaoran6657/Firn/blob/03dd6bfb305c00199ce32ccb1bd72999dfbfb71d/Source/Firn/FirnSnowField.cpp#L346
[simulation-step]: https://github.com/xiaoran6657/Firn/blob/03dd6bfb305c00199ce32ccb1bd72999dfbfb71d/Source/Firn/FirnSnowSimulation.cpp#L538-L685
[recording]: https://github.com/xiaoran6657/Firn/blob/03dd6bfb305c00199ce32ccb1bd72999dfbfb71d/Source/Firn/FirnSnowRecording.cpp#L317
[subsystem-stop]: https://github.com/xiaoran6657/Firn/blob/03dd6bfb305c00199ce32ccb1bd72999dfbfb71d/Source/Firn/FirnSnowSubsystem.cpp#L484
[contact]: https://github.com/xiaoran6657/Firn/blob/03dd6bfb305c00199ce32ccb1bd72999dfbfb71d/Source/Firn/FirnFootContact.cpp#L83-L116
[field-foot]: https://github.com/xiaoran6657/Firn/blob/03dd6bfb305c00199ce32ccb1bd72999dfbfb71d/Source/Firn/FirnSnowField.cpp#L505-L586
[foot-material]: https://github.com/xiaoran6657/Firn/blob/03dd6bfb305c00199ce32ccb1bd72999dfbfb71d/Scripts/CreateFootprintRenderFixture.py
[field-thermal]: https://github.com/xiaoran6657/Firn/blob/03dd6bfb305c00199ce32ccb1bd72999dfbfb71d/Source/Firn/FirnSnowField.cpp#L443-L501
[snow-scene]: https://github.com/xiaoran6657/Firn/blob/03dd6bfb305c00199ce32ccb1bd72999dfbfb71d/Source/Firn/FirnSnowScene.cpp#L42
[particles]: https://github.com/xiaoran6657/Firn/blob/03dd6bfb305c00199ce32ccb1bd72999dfbfb71d/Source/Firn/FirnSnowfallAssetsCommandlet.cpp#L319-L343
[texture]: https://github.com/xiaoran6657/Firn/blob/03dd6bfb305c00199ce32ccb1bd72999dfbfb71d/Source/Firn/FirnSnowDisplay.cpp#L396-L476
[dry-material]: https://github.com/xiaoran6657/Firn/blob/03dd6bfb305c00199ce32ccb1bd72999dfbfb71d/Scripts/CreateDrySnowPrototype.py
[quickstart]: https://github.com/xiaoran6657/Firn/blob/03dd6bfb305c00199ce32ccb1bd72999dfbfb71d/docs/QUICKSTART.md
[verification]: https://github.com/xiaoran6657/Firn/blob/03dd6bfb305c00199ce32ccb1bd72999dfbfb71d/docs/VERIFICATION.md
[scripts]: https://github.com/xiaoran6657/Firn/blob/03dd6bfb305c00199ce32ccb1bd72999dfbfb71d/Scripts/Firn.ps1
[notice]: https://github.com/xiaoran6657/Firn/blob/03dd6bfb305c00199ce32ccb1bd72999dfbfb71d/NOTICE.md
[radial]: https://github.com/xiaoran6657/Firn/blob/03dd6bfb305c00199ce32ccb1bd72999dfbfb71d/Source/Firn/FirnSnowField.cpp#L127
[melt-clear]: https://github.com/xiaoran6657/Firn/blob/03dd6bfb305c00199ce32ccb1bd72999dfbfb71d/Source/Firn/FirnSnowSubsystem.cpp#L170
[clear-detail]: https://github.com/xiaoran6657/Firn/blob/03dd6bfb305c00199ce32ccb1bd72999dfbfb71d/Source/Firn/FirnSnowDisplay.cpp#L513
[snowfall-refresh]: https://github.com/xiaoran6657/Firn/blob/03dd6bfb305c00199ce32ccb1bd72999dfbfb71d/Source/Firn/FirnSnowfall.cpp#L135-L167
[showcase]: https://github.com/xiaoran6657/Firn/blob/03dd6bfb305c00199ce32ccb1bd72999dfbfb71d/docs/showcase/README.md
