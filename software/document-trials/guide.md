# Compare document reviews

## Run a configurable decision study

From the repository root, copy [example.json](example.json), then change the specification path, case facts and author or reviewer model IDs. The spec path resolves from the JSON file. Keep the numbered decision format. `companions` contains the exact domain texts requested by the spec; `peers` maps a decision path to `{"text":"…","approval":"approved|draft|unknown"}`. Supply verified approval status only. Use permitted inputs, not private client material. A case specifies a numbered decision path, binding intent and facts. An optional `draft` starts from existing text instead of generating one. There is no answer key in the plan.

```sh
cd software/document-trials
node compare.ts plan example.json
node compare.ts run example.json
```

`plan` is offline. Review its trial order, contract fingerprint and maximum model calls. Only run with authorized subscription capacity for the models selected. The author and reasoning reviewer are Codex model IDs (medium and low effort respectively); the classifier is Jev. Workflows are `jev`, `reasoning` or `hybrid`. A hybrid non-pass goes to a fresh reasoning reviewer whose judgment **replaces** it. Every changed draft restarts the selected workflow. Ignore a provider exception as evidence of artifact quality: it stops the run. Both entry points check the structure of requested edits, not whether a reviewer was right. A valid edit can make a decision worse. Keep the original, the actual findings and the revised text so a separate scorer can detect that outcome.

A generation is shared by the workflows for that case and repetition. The next repetition generates independently. Order rotates to reduce systematic order effects. New trials use the structured handoff below. Independently check the merits of corrections; the protocol establishes intent to edit, not factual correctness. An unchanged author response stops further review. Keep the same specification, intent and companions through repairs. Do not compare the time spent drafting once with the sum of separate workflows as if they all drafted from scratch.

### Reviewer → author: decision-edits-v1

A review supplies one judgment for the whole document. For example, a failed finding after resolving the named rule looks like:

```json
{
  "verdict": "FAILED",
  "findings": [{
    "requirement": "R3",
    "evidence": "The header includes a status field.",
    "edit": {"operation": "remove", "target": "Status: Active"},
    "change": "Omit record metadata. Preserve the decision title."
  }]
}
```

The edit declares **what kind of change** is requested and **where**. Use `add` to supply content at the target, `remove` to delete offending material, or `replace` to revise it. Target one exact, nonblank, unique line of the submitted Markdown. A missing section can be anchored to its predecessor. This is not an executable patch: the author chooses wording against the shared contract. Jev's selected action and location supply those fields directly; the reasoning reviewer emits them in JSON.

Only the governing failure can trigger repair. Every finding must identify an existing rule and include a valid edit; one missing edit, unknown operation or stale or ambiguous target holds the **entire** batch as incomplete. A pass needs no changes. The harness never guesses permission from the language of `change`. Bad judgments can still contain well-formed edits: record those as reviewer errors during scoring. Older archives replay under their original protocol without authorizing new work.

### Score and reproduce without credentials

Replace RUN_ID with the ID from stderr. Use a **private** location outside the checkout for scoring. Do not use the original doer's or reviewer's session.

```sh
node compare.ts report RUN_ID
node compare.ts blind RUN_ID /private/path/packet.json
# Give the independent reader only the packet. Save the complete packet with its sheet filled in separately.
node compare.ts score RUN_ID /private/path/sheet.json
node compare.ts export RUN_ID /private/path/new-tables
node compare.ts verify /private/path/new-tables
```

The reader checks each document against its own intent, evidence and numbered spec; score correctness, not wording similarity. Return the entire packet, editing only the `sheet` object. Changes to the supplied document or context invalidate the import. Keep its run, mapping fingerprint and IDs, supply a scorer identifier, set each `correct` to a boolean and explain each rating. Exact duplicate text under identical task evidence appears once. Ratings cannot be replaced; record adjudications separately. Labels hide assignments, not clues in the prose. The archive and packet are not public artifacts.

An export contains a shared generation table (`generations.csv`), trial-level outcomes (`trials.csv`), physical model calls including shared generation (`calls.csv`, round -1), and `summary.json`. The generation trial key is the sample ID; join other calls by trial ID. A blank quantity means unknown. The offline verifier recomputes workflow counts and mean times and totals usage separately per model. It does not certify semantic accuracy or provenance. Keep subscription consumption separate from cost estimates. No dollar ranking is possible without comparable dated price schedules. Review all outgoing material under [DR-0007](../../decisions/0007-review-public-changes-before-integration.md).

Only sealed runs can be blinded or scored. Interrupted runs can be reported and exported after the process stops, marked `sealed: false`. Blank measurements must stay unknown, not zero. Keep those attempts in the denominator separate from confirmed completions. Fingerprints identify local evidence, not signed attestations.

### Validate

```sh
bun check --no-script
node --test *.test.ts
DOCUMENT_RUN=RUN_ID ../node_modules/.bin/cucumber-js --require study.steps.cjs study.feature --tags 'not @live and not @structured'
```

For the earlier text-only archive use `DOCUMENT_RUN=run-Bsi3ob` in the command above. To replay the separate structured feedback regression use `FEEDBACK_RUN=run-Cf2V7O ../node_modules/.bin/cucumber-js --require study.steps.cjs study.feature --tags @structured` with that private archive available. For the self-contained offline scoring walkthrough use `../node_modules/.bin/cucumber-js --require study.steps.cjs study.feature --tags @offline`. The full walkthrough expects an independently scored example run. For a new authorized live invocation use `DOCUMENT_LIVE=authorized ../node_modules/.bin/cucumber-js --require study.steps.cjs study.feature --tags @generated` **instead of** running the example twice. The separate `@supplied` check uses one changed specification, one supplied draft, Jev only and no repairs. Both tags require live permission.

## Original fixed comparison

Run from the factory root in the devcontainer with Node 26. The harness uses the local numbered decision specification, its resolver and the Jev and reasoning adapters in `software/artifact-review/`. It needs the decision-fit candidate, not just the base revision.

```sh
node software/document-trials/compare.ts --help
node --test software/document-trials/trial.test.ts
```

**Live calls:** Only with permission for both providers and the fixed-price accounts. Check coverage and disable paid extras before starting. The SDK checks model availability and Codex subscription login, not plan balances. The input is two synthetic Markdown decisions, not private client or benchmark material. There are no generated programs, tools for participants, automatic retries or provider substitutions.

```sh
node software/document-trials/compare.ts run
```

The run prints an identifier on stderr and JSON on stdout. The private archive under `~/.factory-traces/document-trials/RUN_ID/` contains complete prompts and outputs. Never publish it. The author consumes the same state the reviewer saw plus the governing review only. A classifier can make two calls for one judgment. A substantive incomplete judgment can escalate in the hybrid; a service failure stops collection. A new run creates a different archive.

## Audit without model calls

After the process exits, substitute its printed identifier for RUN_ID:

```sh
node software/document-trials/compare.ts report RUN_ID
cd software/document-trials
DOCUMENT_RUN=RUN_ID ../node_modules/.bin/cucumber-js --require comparison.steps.cjs comparison.feature --tags 'not @live'
```

To exercise the real run command as an acceptance test, use `DOCUMENT_LIVE=authorized ../node_modules/.bin/cucumber-js --require comparison.steps.cjs comparison.feature --tags @live` from this directory instead of starting a second run. This sends live requests and reports a fresh identifier.

The offline acceptance walkthrough expects a completed run containing a repair and independent scores. After the run, give an independent reader the frozen contract, facts, intended policy and each distinct final text in random order with opaque labels. Withhold model identities, judgments, corrections and trial assignments. Map each returned label back to its exact text. Save a private `scores.json` array in the archive, one object per distinct final text: `hash` (the matching report finalHash), `correct` (boolean), `scorer` and `reason`. This is a separate human or authorized scoring step, not part of workflow spend. The check verifies coverage and identity, not whether the scorer is infallible. It also examines a truncated copy in a temporary home. The unit tests simulate other branches. Run `bun check --no-script` here for type checking.

1. Start with the trials in `plan.json`, not just the successful outputs. Compare the frozen packets and source hashes. The digest is SHA-256 of JSON serialization, including quotes for source strings.
2. In `events.jsonl` group by trial, then round and role. Join requests to responses by call number. Sum measured usage separately by model. Requests count as attempts. Without a provider response, calls and usage remain unknown. Missing values are null; zero is a measurement. Provider usage is not a bill.
3. Compare the first governing judgment with the seeded defects. The first case conforms. The second adds status metadata and omits the storage cost. Count a wrong reason separately from a wrong verdict. The report's first-review time sums assessments through the first governing judgment, including any escalation.
4. Compare each revision to its predecessor and inspect the next assessment. An identical author response stops the trial as non-convergent before another assessment. The report separates unchangedAttempts from revisions that actually changed the text. The last accepted text is the last revision or the starting artifact when no revision occurred. Check meaning independently. A text change can be harmless; a keyword match doesn't prove a correct cost explanation.
5. End events distinguish acceptance, incomplete judgment and exhausted corrections. A started trial without an end is reported interrupted even if read while still running. An unstarted trial has no observations. Only complete newline-terminated journal records are read; any torn final write is flagged. For new trials, a rejection without a structured edit is held as incomplete. New fixed plans record `fixedRepairPolicy: structured-only-v1`. They send a valid governing batch to the author within the repair limit even when it would change an already correct heading or remove a binding recovery condition. Only replay of older structured fixed plans without this marker checks the historical R2 and R7 holds. Earlier text-only records retain their recorded outcomes. Never compare runs as if these policies were identical. The report joins scores by exact document hash; look for accepted outcomes marked incorrect as well as unscored rows. Errors reading the archive do not imply a model failure.

The reusable boundary is `loop.ts`: a packet, an assessment function, an author function and an event sink. `decisions.ts` supplies the current drafts and diagnostic checks. Do not add a second document family until its expected behavior and evidence are agreed.
