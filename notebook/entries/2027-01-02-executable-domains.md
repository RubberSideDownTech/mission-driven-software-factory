# What if the domain model is the code we keep?

2 January 2027 · Architecture research for tools we need in the factory. **We have working examples of portable rules. We have not shown that a replacement preserves them.**

We want a domain expert to be able to change a rule by examining its consequences, without having to inspect production code. We want agents to build different interfaces to that rule without reinterpreting it each time.

**Where we stand:** We ran one compiled model in different hosts, found a short disagreement between two supplied rules and caught mistakes the compiler accepted. We haven't shown that an agent can discover a missing rule unaided, or that we can swap a store without losing evidence. [The studies, tools and remaining checks](2027-01-02-domain-tools.md) explain the limits.

## Start with a decision someone needs to make

**Does this review cover the work in front of me?** This is a candidate for discussion, not a commissioned tool. The [existing review workflow](../../stories/review-one-decision-05852d32-c9f6-4890-8d30-668e22fdd491.md#ac-1) already identifies the draft, requirements and evidence assessed.

Suppose the only recorded review passed draft A against requirements 1. Keep the draft and supporting evidence fixed.

| What the steward opens | What an agent can report |
|---|---|
| A against requirements 1 | The pass applies to this combination. |
| A against requirements 2 | The pass still belongs to A under 1. There is no assessment of A under 2. |
| A against requirements 1, but the review store is unavailable | We cannot tell which reviews exist. |

In the second case, check what changed in the requirements. In the third, first recover access to the evidence. Neither is a failed review. Even the first is not [approval to integrate](../../decisions/0007-review-public-changes-before-integration.md).

## One decision, several interfaces

The [factory architecture](../../software/architecture_spec.md) already calls for a functional core and an imperative shell. We want to combine that with Alistair Cockburn’s [ports and adapters](https://alistair.cockburn.us/hexagonal-architecture). The application describes the operations it offers and needs in domain terms. Those contracts are its **ports**. Adapters translate to and from particular technologies.

Here is one possible request path. Arrows show calls, not source dependencies.

```text
Human interface     Agent tool      Future interface
      adapter         adapter            adapter
          ↘              ↓              ↙
          Input port: check review coverage
                         ↓
                  Application shell
                   ↙             ↘
       Decide coverage        Output port: read reviews
        (pure domain)                   ↓
                                  Storage adapter
```

1. An adapter translates a selection or tool request into a question about specific revisions. People and agents can ask the same question without using the same interface or having the same permissions.
2. The shell enforces access and obtains evidence through the output port. A file or database adapter implements that port. It must distinguish a successful empty lookup from a failed read.
3. Given the requested revisions and available facts, the model decides what the evidence supports. It reads no clock, screen, database or network. The shell supplies time explicitly if a rule needs it and performs any permitted actions separately.
4. A person might see “Reviewed against previous requirements.” An agent might receive the two revision identifiers and a mismatch. Neither adapter gets to decide whether an old pass counts.

A new interface should need a translation, not another copy of the rules. If it needs a distinction the model cannot express, bring that fact back to the expert. Don't force every interface into the shape of the first screen.

## How a person changes the model

Start with a recent case. Use the expert's nouns to explore types and relationships. As in our [use of EventStorming](../../domain/references.md#design--problem-framing), distinguish what happened from the policy for what should happen next. Shape the types like puzzle pieces: a draft identifier shouldn't fit a slot for a requirements identifier. Two different revisions of the same kind may still fit. Compare their actual identities too.

Borrow [Matt Wynne’s Example Mapping and the earlier counterexample exercise](2026-12-14-properties-and-counterexamples.md) to expose a question. Change one fact, run the competing rules and show the smallest understandable contrast. The expert can [reject both interpretations](2026-12-28-domain-interview.md). If the answer is unknown, keep it open rather than inventing a default so the model runs.

Play back which examples would change and which must still hold. Keep the reason and scope with the agreement. Distinguish [a proposal, the current agreement and what a build demonstrated](2026-12-14-stories-as-deltas.md). For existing code, borrow Michael Feathers’ characterization tests from *Working Effectively with Legacy Code*: first describe what happens today. Check that against the agreement before preserving what could be a bug.

## What could an agent replace?

[Chad Fowler](https://chadfowler.com/regenerative-software/3msssevtkqc2c/) allows executable code in a durable specification and describes incremental regeneration. Our open question is **where to draw that boundary**, not whether to rewrite everything on every change.

| Alternative | What a new builder gets | What it would teach us |
|---|---|---|
| Keep the executable model. Replace a view, tool or storage adapter. | The versioned core and port contracts. | Can a new adapter preserve the decisions without copying policy? We still have to maintain the model and its toolchain. |
| Replace the core too. | The domain language and behavioral obligations, without access to the old decision code. | Can another implementation recover the distinctions? If we must describe the whole program twice, what did we gain? |

In both cases retain the [human agreement](../../decisions/0004-establish-an-explicit-behavioral-contract.md), examples, independent checks and evidence of which revision they cover. Replacing storage code must not erase existing records or outstanding obligations. Running the same binary in another host demonstrates neither kind of replacement.

## Where to pick up

Ask the steward for one recent review where it was hard to tell what a pass covered. If existing tools already answer it clearly, pick another factory decision. Otherwise agree on what each actor needs to see and do before proposing a build.

The two candidates for modeling that decision are **Blood** and **TypeScript with Effect**. We want to know which mistakes a build can reject deterministically, rather than relying on an agent to remember a prompt. The current factory standard remains TypeScript and Bun. We have not selected a language, approved a migration or established a need for a general library or a Roam plugin. Revisit those choices when a concrete task exposes a limit, consistent with the [earlier verification handoff](2026-12-31-client-inner-loop.md#what-would-reopen-the-investigation).
