# Document Specification: `CHARTER.md`

## 1. Purpose & Role

`CHARTER.md` is the **fixed North Star** of the software factory. It defines *who* participates, *what* the factory exists to do, *why* it uses a dual-loop structure, *where* it operates from local to remote, and *when* human authority applies across `HITL`, `HNTL`, and `HOOTL` modes.

## 2. Target Audience

* **Primary:** The factory creator/architect, mission partners, and human reviewers.
* **Secondary:** AI agents checking whether proposed work, experiments, or changes align with core principles and authority boundaries.

## 3. Authority Tier & Evolution Rules

* **Authority Tier:** **Tier 1 (Human-Only)**.
* **Editing Rule:** Only humans may edit `CHARTER.md`. Agents may draft proposed changes elsewhere for human consideration, never directly modifying this file.
* **Change Cadence:** Rarely changed. Updates require deliberate human decision and clear justification.

## 4. Scope Boundaries

### What Belongs in `CHARTER.md`

* Mission purpose (serving mission-driven organizations and advancing a unified model of software factories).
* Human and agent roles and trust progression (`HITL` -> `HNTL` -> `HOOTL`).
* Dual-loop model (outer discovery/experimentation loop vs. inner regulated execution loop), loop handoffs, and limits of the process-control analogy.
* The three **Authority Tiers** and rules for evolving trust.
* High-level local-to-remote scope.

### What Does Not Belong in `CHARTER.md`

* Specific directory trees, file names, CLI commands, model names, or tool configurations (belongs in relevant `software/` documentation).
* Detailed term-by-term dictionary definitions (belongs in `GLOSSARY.md`).
* Historical summaries or bibliographies of external thinkers/tools (belongs in `REFERENCES.md`).

## 5. Newcomer & Validation Checklist

* **For Someone Unfamiliar with the Domain:** Explains *why* the factory is built around learning and safe iteration rather than raw code output, without requiring prior mastery of every underlying theory.
* **Human & Agent Validation Check:**
  * Contains no implementation specifics (paths, commands, models, vendors).
  * Preserves both loops, loop handoffs, and all three authority tiers.
  * Keeps human authority clear on mission goals, guardrails, and promotion rules.