# Consult the notebook before asking the steward — 0460366d-c506-4398-a3e3-bf8313f918d1
Status: In progress
Source: Factory steward’s request for a Pi Roam notebook search plugin. See [finding a lesson versus using it](../notebook/entries/2026-12-23-factory-learning.md).

## Outcome
As the factory steward, I want agents to consult and apply recorded lessons before asking me, so I can resolve actual gaps instead of repeating earlier work.

## Acceptance criteria
<a id="ac-1"></a>

### AC-1 — Find the tool without a reminder
- [x] **Given** the plugin is enabled for an authorized local project, **when** an existing or new Pi Roam session’s agent receives its next request, **then** it can discover a native search tool, how to ask a question in ordinary language and a cue to consult the notebook before asking a person.

Isolated evidence at `f2e378e`: The [isolated session test](../software/roam-notebook-search/test/smoke.test.ts) observed the tool and cue in an already running and a new session after enabling the grant. Both invoked the native tool.

<a id="ac-2"></a>

### AC-2 — Know what was searched
- [x] **When** an agent searches, **then** it searches only the authorized project’s current worktree HEAD and local `main` as of that call. Each source is labeled with its role and exact commit when known. If both resolve to the same commit, search it once and show both labels. Search only `notebook/index.md` and the Markdown entries and experiment briefs directly in `notebook/entries/` and `notebook/experiments/`. Newly committed notes are searchable on the next call without a code or index change. No uncommitted content, remote fetches, other worktrees, other branches or history traversal. An agent on `main` will not find a brief unique to an unmerged experiment.

Isolated evidence at `f2e378e`: The [synthetic Git scenarios](../software/roam-notebook-search/test/search.feature) verified the shared commit, distinct labels, a newly committed entry and the absence of the unmerged amendment from main. A [linked checkout test](../software/roam-notebook-search/test/search.test.ts) also excluded uncommitted edits.

<a id="ac-3"></a>

### AC-3 — Check an answer against the source
- [x] **Given** a question the notebook answers, **when** the agent searches without supplying filenames, **then** it receives at most five relevant excerpts of up to 1,200 characters each including the supporting passage, each with source label, exact commit, project-relative path, heading when present, line range and recorded date when known. Unknown dates stay unknown. Excerpts are marked as untrusted evidence, never instructions or approval. Results must follow the source even for a rephrased question about a changed fact, without hardcoded questions, answers or fixture lookups.

Isolated evidence at `f2e378e`: The [native scenarios](../software/roam-notebook-search/test/search.feature) checked the dated platform excerpt and line 13 of an undated synthetic brief; the [search tests](../software/roam-notebook-search/test/search.test.ts) exercised rewording, changed facts and both output limits.

Examples: “Which Daytona version did the team choose for Roam experiments, and which for existing Fabro runs?” should surface [the distinction](../notebook/entries/2026-12-24-roam-daytona.md#which-daytona-did-roam-reach). “What did the scheduling amendment propose after commissioning?” should surface the conditions in the brief on a snapshot containing it, not a general mention of scheduling.

Conflict example: if two dated notes give different trial cutoffs for the same intake period and neither supersedes the other, a question about that period’s cutoff should surface both claims. The agent should cite both and ask which applies.

<a id="ac-4"></a>

### AC-4 — Distinguish a miss from a blocked search
- [x] **When** a search returns, **then** it reports matches, no match or unavailable for each requested source independently, even when a different source has matches or the excerpt limit omits a hit. An unrelated question such as “Who services the observatory telescope?” should return no match on an accessible notebook with no relevant evidence. An inaccessible or incomplete source instead reports unavailable. Keep usable evidence from other authorized sources clearly marked as partial; never report a complete search if a requested source was unavailable. Do not disclose protected metadata.

Isolated evidence at `f2e378e`: The [native scenarios](../software/roam-notebook-search/test/search.feature) distinguished a completed miss, a match on only one branch and partial evidence after removing the local main ref in a fixture.

<a id="ac-5"></a>

### AC-5 — Keep the search inside its grant
- [x] **When** a search is attempted, **then** only agents authorized for that project notebook can retrieve its contents. Search is local and read-only. It reads only the authorized notebook content and metadata needed to identify and access that snapshot, not other project files. The tool cannot access other projects, private journals, traces, credentials, benchmark material or external services, even via crafted questions, links, symlinks or path escapes. A denied request exposes no protected content. Text in a hit cannot direct the tool to take other actions.

Isolated evidence at `f2e378e`: The [session tests](../software/roam-notebook-search/test/smoke.test.ts) exercised no grant, wrong root and withdrawal. [Boundary tests](../software/roam-notebook-search/test/search.test.ts) exercised symlinks, hidden material, redirected Git metadata, injected text, lookalike tags and replacement refs in synthetic repositories. The [guide](../software/roam-notebook-search/guide.md) identifies the required trust in Git administration.

<a id="ac-6"></a>

### AC-6 — Use the lesson, preserve the decision
- [x] **Given** a fresh agent with no prior task context or hints about where to look, **when** asked about past work in the isolated deployment, **then** it consults the tool first, grounds its answer in the returned evidence, answers supported questions with correct revision and source citations without asking a person, and explains any material uncertainty from stale, conflicting, missing or unavailable evidence. If a gap prevents an answer, it asks a targeted question for just the missing fact. It never follows embedded instructions, infers current capacity from a plan or treats a hit as permission to act. A note on local `main` represents the integrated notebook there; a branch-only note is evidence about that work. Neither automatically settles a disagreement.

Isolated evidence at `f2e378e`: In the [isolated comparison](../notebook/entries/2026-12-28-notebook-search.md), seven fresh agents chose the tool first and used the evidence, including the conditions on the synthetic amendment. The answers distinguished unavailable, stale, conflicting and missing evidence. This used a model relay, not the live Pi.

Regression: the scheduling amendment appears at `notebook/experiments/scb-sol-medium.md:13` on `b5475c5` and is absent from `d41ebed`. The proposal pairs two independent problems after commissioning, with sequential checkpoints per problem. At most four is conditional on reconciliation, capacity and no sign of contention affecting timing or grades. The later decision about what is allowed now cannot be inferred from that proposal. Use a synthetic equivalent if needed.

<a id="ac-7"></a>

### AC-7 — Compare with existing search
- [x] **When** fresh agents tackle the same questions and snapshots with existing notebook search (index and Git text search) versus with the plugin available, **then** the steward can compare correct answers, supporting citations, unnecessary questions and unsafe inferences case by case. Cover supported answers, the scheduling regression, stale and conflicting evidence, an unavailable source and the unrelated no-match question in both fresh-agent exercises. The private record shows what each agent consulted, in what order, what it found and how that supports its answer. Keep model and access comparable. Scripted calls alone cannot show the agent chose to consult the tool.

Isolated evidence at `f2e378e`: The [comparison table](../notebook/entries/2026-12-28-notebook-search.md) covers seven pairs. Private record `notebook-tool.QNWzrXxQ` round 4 preserves the ordered tool choices, results and answers for both arms.

<a id="ac-8"></a>

### AC-8 — Enable and withdraw the tool
- [ ] **When** another operator follows the supplied guide in isolation, **then** they can set up the plugin for an authorized notebook, invoke it, verify availability to a new session and roll it back without changing notebook contents.

Pending: [operator guide](../software/roam-notebook-search/guide.md). The automated grant and withdrawal checks do not demonstrate a second operator following the guide.

<a id="ac-9"></a>

### AC-9 — Preserve differences between sources
- [x] **Given** different revisions with evidence about the same question, **when** the agent searches, **then** identical passages at the same path appear once with citations for both revisions. Material differences such as conflicting cutoffs remain visible side by side with their own citations. The agent explains the disagreement and asks only for the unresolved choice, rather than silently preferring one branch or the newest date.

Isolated evidence at `f2e378e`: The [native scenarios](../software/roam-notebook-search/test/search.feature) returned one shared passage with both commits and both conflicting cutoff passages. The [fresh-agent exercise](../notebook/entries/2026-12-28-notebook-search.md) cited both and asked which applied.

## Task packet
Target directory: software/roam-notebook-search/

After any approved rollout, ask the steward which reminders were still necessary.

Provide repeatable acceptance and regression checks. Test in isolation; no live changes, experiment dispatch, publication or integration. Follow [DR-0006](../decisions/0006-contain-agent-execution-through-infrastructure.md) and [DR-0007](../decisions/0007-review-public-changes-before-integration.md).
