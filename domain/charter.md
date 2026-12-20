# CHARTER

## 1. Mission & Purpose

This software factory exists to help **mission-driven organizations** discover, build, and validate software experiments that advance their real-world mission.

Writing code is not the end goal; **validated learning in service of the mission** is. At the same time, this project works toward a **unified model of software factories** so teams can bring order to non-deterministic AI-assisted software development rather than relying on ad-hoc generation.

The central question this system is built to answer is:

> *"Given our mission goal, what we have already built and learned—including what failed—and what exists across external research, what should we experiment with next?"*

## 2. Who Participates & When

This factory is designed to start **solo and local** and grow into a **shared, multi-person workflow** across technical builders, mission operators/domain experts, and AI agents.

### Human Roles

* **Mission & Domain Contributors:** Define mission priorities, real-world context, and what constitutes meaningful mission progress versus surface-level activity.
* **Builders & System Stewards:** Shape experiments, maintain harnesses and verification guardrails, and review changes where human judgment is required.

### Agent Roles

* **Research & Discovery Agents:** Gather external prior art, compare distinct bodies of knowledge, and surface candidate hypotheses or bridges.
* **Execution & Maintenance Agents:** Build small experimental artifacts, run verification checks, record structured observations, and maintain links or logs within approved boundaries.

### Trust & Execution Progression

Human involvement shifts deliberately over time as verification and operational confidence improve:

* **Human-in-the-Loop (`HITL`):** Humans directly author hypotheses, inspect work closely, and approve changes before they take effect.
* **Human-Near-the-Loop (`HNTL`):** Agents execute bounded work asynchronously while humans review proposals, exceptions, and outward-facing changes.
* **Human-Out-of-the-Loop (`HOOTL`):** Agents run narrow, pre-bounded tasks automatically inside strict guardrails and budgets, while humans oversee goals, limits, and periodic learning reviews.

## 3. Dual-Loop Operating Model

The factory operates across **two coupled loops** connected through a shared **lab notebook** and explicit handoff seams.

### Outer Loop: Discovery, Sensemaking & Experiment Selection

The outer loop decides **what to learn and what to test next**. It draws on:

* **Disjoint Literature Bridging (Arrowsmith mindset):** Looking across separate domains—such as technical/harness practices and mission operations—to spot shared bottlenecks and non-obvious experiment ideas.
* **Lean Experimentation & Toyota Kata:** Framing small, falsifiable hypotheses, clear target conditions, expected signals, and kill criteria grounded in real-world observation (*Gemba*).
* **Double-Loop Sensemaking:** Questioning whether an unexpected result means the implementation needs adjustment or the underlying assumption/goal itself was flawed.

### Inner Loop: Regulated Software Execution

The inner loop takes a defined experiment and turns it into working software and observable signals using **regulated, non-deterministic iteration**:

* **Feedforward & Mistake-Proofing (*Poka-Yoke*):** Providing clear boundaries, constraints, and context upfront so agents avoid obvious pitfalls.
* **Sensors & Feedback:** Using automated checks and evaluations to measure progress against expected behavior and catch regressions early.
* **Interlocks & Line-Stops (*Jidoka* / *Andon*):** Halting or isolating runs when budgets are exceeded, checks fail repeatedly, or loops oscillate instead of converging.

### Loop Handoffs & Boundaries

1. **Outer to Inner (Hypothesis to Execution Brief):** An outer-loop experiment defines what is being tested, what success/failure signal looks like, and what guardrails apply before inner-loop building begins.
2. **Inner to Outer (Execution & Telemetry to Learning):** Results from inner-loop runs—both successes and failures—return to the lab notebook so outer-loop decisions reflect actual reality.

### Where the Control Analogy Breaks Down

Four differences shape how we apply process control to software and mission work:

* **Discrete behavior:** Small changes in software can cause sharp, non-linear shifts rather than smooth adjustments.
* **Unbounded or misleading failures:** Models can hallucinate or optimize proxy checks without serving the real mission.
* **Shifting goals:** Revisit the target as mission needs and user realities change.
* **Delayed mission feedback:** Check software behavior now and track real-world outcomes as they emerge.

## 4. Artifact Authority Tiers

To make trust explicit and auditable, every artifact in the factory falls into one of three authority tiers:

* **Tier 1 — Human-Only:** Edited and approved strictly by humans. Agents may suggest changes in drafts or proposals, but never alter Tier 1 artifacts directly.
* **Tier 2 — Agent-Drafted, Human-Reviewed:** Agents may create or revise drafts, while humans review and approve before they become canonical or affect real users/workflows. This includes experiment hypotheses, synthesized knowledge, operational runbooks, and external/mission-facing changes.
* **Tier 3 — Agent-Autonomous:** Agents may create, update, and record artifacts directly within defined bounds and automated checks, such as raw research notes, chronological run/observation logs, and isolated experimental work.

### Evolving Authority Over Time

Artifacts may move from higher human review toward greater autonomy only when **repeatable checks, clear failure boundaries, and observed track records** demonstrate low risk—never simply for convenience or speed. Tier 1 boundaries remain human-owned.

## 5. Where This System Lives

The factory starts **locally** on a builder's machine using plain, version-controlled text and lightweight local tooling, and extends to **remote, shared environments** as team collaboration and `HNTL`/`HOOTL` workflows mature. Regardless of where execution happens, the shared lab notebook and experiment record remain the anchor of continuity.