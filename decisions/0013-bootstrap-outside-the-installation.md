# DR-0013: Keep bootstrap independent of the installation it manages

## Context

An operator wants to start a [factory installation](../domain/glossary.md#core-loops--architecture) from a checkout and an authorized cloud account. A deployment assistant running only inside the target would be missing precisely when the operator first needs it. A more subtle version of the same dependency is a separate client whose only record of previous provisioning lives on the target.

## Decision

Keep the means to plan, authorize and account for deployment outside the installation being managed. The operator must be able to start a new installation without a running one, and to distinguish an interrupted or missing installation from a new request without relying on the missing system.

The installation can help prepare its successor. It cannot be the only place to retrieve the approved recipe or the authority to apply it. The same distinction applies if a [mission workspace](../domain/glossary.md#core-loops--architecture) develops the factory itself.

## Consequences

The operator can investigate a failed setup without starting another copy to ask what happened. In exchange, the operator must maintain a trusted path and protect records outside the installation. Losing access to those records can block a retry. Starting over from an empty installation is not recovery of previous work.

[Infrastructure containment](0006-contain-agent-execution-through-infrastructure.md) still limits what each participant can do, including during bootstrap. It would not by itself prevent an isolated installer from depending on the service it must create. See the [bootstrap investigation](../notebook/entries/2026-12-24-roam-bootstrap.md) for the original problem.
