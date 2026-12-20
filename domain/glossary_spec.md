# Document Specification: `GLOSSARY.md`

## 1. Purpose & Role

`GLOSSARY.md` defines the **ubiquitous language** of the software factory. It aligns technical builders, non-technical mission contributors, and AI agents on shared terms so language does not drift or cause misunderstandings across loops.

## 2. Target Audience

* **Primary:** Both human contributors (especially newcomers and mission domain experts) and AI agents reading or writing factory artifacts.

## 3. Authority Tier & Evolution Rules

* **Authority Tier:** **Tier 2 (Agent-Drafted, Human-Reviewed)**.
* **Editing Rule:** Agents may propose new entries, clarifications, or term disambiguations; humans review and approve additions/changes so canonical definitions stay accurate and clear.
* **Change Cadence:** Updated incrementally as new concepts emerge from research, experiments, or team conversations.

## 4. Scope Boundaries

### What Belongs in `GLOSSARY.md`

* Core terms across the factory's outer loop, inner loop, lab notebook, process/TPS concepts, and authority/execution modes.
* Plain-language definitions paired with how each term works in practice.
* Notes disambiguating terms that could otherwise be confused (such as technical checks vs. mission impact).

### What Does Not Belongs in `GLOSSARY.md`

* Governance policy or authority rules (belongs in `CHARTER.md`).
* Step-by-step setup, file paths, or workflow instructions (belongs in `software/` documentation).
* Deep historical background on authors or projects (belongs in `REFERENCES.md`).

## 5. Newcomer & Validation Checklist

* **For Someone Unfamiliar with the Domain:** Acts as a practical translation guide so non-specialists can understand jargon used in discussions, briefs, and logs.
```review-contract
question: Does each entry explain the term in plain language and show its practical meaning in the factory?
question: Can a reader tell what happened from the status? For example, can they distinguish a rejected artifact from a review that stopped before reaching a verdict?
question: Are definitions distinct and consistent, without duplicate or contradictory meanings for the same term?
question: Do definitions remain accurate if a workflow changes, linking to the relevant decision rather than restating required behavior or its rationale?
```