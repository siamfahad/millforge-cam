# MillForge CAM

A browser-first, independent furniture CAD/CAM workbench. Import a BuildCost Studio manufacturing project or start a blank job, derive cabinet panels, edit blanks and machining features, optimize sheet layouts, simulate linear toolpaths and export production artifacts. No account, external API, database or machine connection.

## Run locally
Node.js 22+, `npm ci`, `npm test`, `npm run dev`. `npm run build` creates static `out/` hosting output.

## Workflow
1. [BuildCost Studio](https://buildcost-planner.vercel.app/cabinetry/) → Cabinetry → Manufacturing exchange → export a room or all rooms as `.bcs`.
2. Import in MillForge, review dimensions (mm), frameless construction assumptions and component quantities. Manual panel geometry, edge allowances, grain, tool suggestions and stock settings are editable.
3. Review deterministic guillotine nesting; oversized panels stay unplaced. Select a sheet and tool in CAM, then simulate and inspect the generated program. Hardware suggestions are disabled until enabled individually. Review every enabled operation and generate separate files per tool and sheet.
4. Reports → export `.mfr`, then import on BuildCost. Source signatures detect dimension changes; estimates are not automatically overwritten.
5. Save `.mfcam` job backups, CSV cut list, SVG/DXF panel drawings and PDF production summary.

## Contract (v1)
`.bcs`: format `buildcost.manufacturing`, version 1, units mm, project name, rooms with immutable source IDs, cabinet IDs and measurements. No customer names, contact details or prices. `.mfr`: format `millforge.production`, version 1, units mm, source signatures, material sheet counts, panel totals and unplaced count. Both applications validate version and structure. `.mfcam` contains local project data and editable manufacturing settings. Data stays in browser local storage unless exported.

## Simulation scope
Rectangular frameless panel model, simple drawer construction, heuristic sheet nesting, editable straight-line rectangular profiles and holes/pockets. Assembly preview is conceptual isometric; not a general solid-modeling kernel. The simulator and independent subset parser verify coordinate ranges, basic feed/spindle state, low rapid motion and end state, and the generator checks cutter swept clearance and part boundaries. It does not simulate stock removal, fixtures, clamps, holders, machine kinematics, acceleration, tool deflection, vacuum hold-down, controller quirks or real hardware. Default feeds, speeds, offsets and hardware positions are illustrative, not manufacturing recommendations.

Post-processors emit a deliberately restricted dialect: GRBL-style (.nc), Mach3-style (.tap), LinuxCNC-style (.ngc), absolute millimeters, G54, stock-top Z0, explicit linear moves, manual tool selection. No native proprietary formats or certified machine compatibility. See [GRBL commands](https://github.com/gnea/grbl/wiki/Grbl-v1.1-Commands) and your actual controller's manual. Never run unverified generated programs on physical machinery. Qualified operators must independently verify controller syntax, actual tooling, offsets, clearance, workholding and machining procedure using their machine-specific validation workflow.

## Stack
TypeScript, Next.js, React, CSS, SVG, jsPDF, Vitest, browser local storage, Vercel static hosting.
