# DR-0010: Define abstractions by what their users rely on

## Context

An abstraction lets someone use a capability without understanding every detail behind it. The hard part is deciding which differences can safely be hidden.

For example, the [SCB laboratory](../software/scb-problem/README.md) needs to identify an attempt. Requiring a particular tool’s run ID would tie every alternative to that tool. But treating “the work timed out” and “we never received a result” as the same outcome would hide a difference the operator needs to investigate.

## Decision

Define an abstraction by what the people or systems using it need to know and can rely on. Keep other details with the implementation that owns them.

Use two questions to decide what belongs in the shared contract:

- **What could change behind this boundary without changing what someone can safely do or conclude?** Keep those details out of the contract. Preserve access to them separately when needed for diagnosis or accountability.
- **What difference would change someone’s next action or make a conclusion invalid?** Make that distinction explicit. If an implementation cannot provide a promised guarantee, expose the limitation rather than inventing an equivalent.

Workflow steps alone don’t tell us where to draw a boundary. [David Parnas](../domain/references.md#design--problem-framing) suggests looking for design decisions that could change independently, even when they span several steps. Recording an attempt and retrieving it are different steps, but both depend on where it is stored. If callers use an attempt identifier instead of constructing file paths, the storage layout can change without changing either caller.

**Design for change, including replacement. Don't build for speculation.** Accommodating a change may mean modifying an implementation or replacing it entirely. Do not introduce additional abstractions solely to accommodate [hypothetical future requirements](0003-try-the-simplest-thing-that-could-work.md).

Following [Liskov and Wing](../domain/references.md#design--problem-framing), **a replacement must demand no more from callers and guarantee no less than the shared contract specifies.** If callers can look up an attempt by identifier alone under that contract, a replacement cannot also require a file path. If the contract distinguishes a timeout from a missing result, a replacement cannot report both as “unknown.”

The same questions apply to a concept or a summary as well as an interface. A count of “people served” might omit how appointments were scheduled. It must distinguish individuals from visits if someone uses it to estimate how many people a program reached.

## Consequences

Users can depend on fewer details, so changing an implementation should require fewer unrelated changes. Each implementation must translate its own behavior faithfully, and people maintaining the abstraction must understand how others use it.

A narrow contract can hide a useful capability. When someone needs it, decide whether to extend the shared promise or offer a separate capability.
