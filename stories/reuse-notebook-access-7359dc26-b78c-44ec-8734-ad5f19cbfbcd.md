# Use the notebook wherever agents already work — 7359dc26-b78c-44ec-8734-ad5f19cbfbcd
Status: In progress
Source: The steward asked to remove the separate notebook authorization after installing the [first version](consult-notebook-first-0460366d-c506-4398-a3e3-bf8313f918d1.md). Agents already have file access.

## Outcome
As the factory steward, I want agents to find recorded lessons wherever they already work in this factory, so I don’t need to manage a second set of permissions or remind each session to check the notebook.

## Acceptance criteria
<a id="ac-1"></a>

### AC-1 — Use existing access
- [x] **Given** the plugin is installed and an agent can read files in a local factory worktree, **when** it works in an existing or new session, **then** the same native tool and before-asking cue are available on the next request without a notebook grant or additional setup per user, session or worktree. The former Factory notebook settings form is gone and no prior grant is required or relied on.

At `c9596be`, the [session test](../software/roam-notebook-search/test/smoke.test.ts) exercised a worker reload and a fresh session without any notebook settings. The existing live session also invoked the tool after installation.

<a id="ac-2"></a>

### AC-2 — Stay in the caller’s worktree
- [ ] **When** agents search from the main checkout and from a linked worktree of the same repository, **then** each sees only its own committed HEAD and local main. A branch-only brief is visible to the latter, never to the former. Preserve the [original search, citation, evidence and comparison promises](consult-notebook-first-0460366d-c506-4398-a3e3-bf8313f918d1.md#ac-2), including read-only boundaries, setup and rollback without changing notebook contents.

The [linked worktree scenario](../software/roam-notebook-search/test/access.feature) and [local trial](../notebook/entries/2026-12-28-notebook-search.md#later-on-december-28-installation-and-access-were-different-checks) exercised both locations. The independent walkthrough of setup and rollback remains outstanding. The [December 28 follow-up](../notebook/entries/2026-12-28-notebook-search.md#december-28-review-a-citation-can-borrow-the-wrong-context) repeats the paired comparison at `d04bc38`.

<a id="ac-3"></a>

### AC-3 — No extra access
- [x] **When** an agent lacks local machine access or its file read tool, loses that access, or works in an unrelated repository, **then** search releases no notebook content or protected metadata, even if it had access earlier. Search never reveals content or metadata beyond current file access; if only one revision remains readable, return its results as partial. The plugin never enables file tools or changes permissions.

At `c9596be`, the [session test](../software/roam-notebook-search/test/smoke.test.ts) checked missing local environment, unrelated repository and loss of read access. The [search scenarios](../software/roam-notebook-search/test/search.feature) exercised partial results.

## Task packet
Target directory: software/roam-notebook-search/

Compare with the installation at `9e593e5`. After a supervised rollout, check whether agents in different worktrees can use the notebook without anyone setting up access for them. Keep live installation distinct from independent validation and integration.
