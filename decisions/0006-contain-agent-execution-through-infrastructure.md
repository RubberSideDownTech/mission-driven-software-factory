# DR-0006: Contain agent execution through infrastructure

## Context

An agent can misinterpret a request or act on untrusted material in a public repository. A person at the keyboard may not notice before an action takes effect. An unattended run has no such opportunity for intervention. Instructions alone cannot limit what a compromised agent can do.

## Decision

Humans grant authority through [Agent IT](../domain/glossary.md#human--agent-authority). Agents exercise that authority. Infrastructure enforces its limits. For example, if a person authorizes an agent to provision, manage and release resources autonomously for a task, the agent need not ask again for each operation within those limits. Only humans can authorize a wider scope.

Assume any agent, including an orchestrator, may be compromised. Apply the principle of least privilege through infrastructure: restrict each agent, workspace and worker to the data, services, actions and resources its task requires. Apply these limits to interactive and autonomous work, including spawned agents and generated code. Agents cannot expand their own permissions or grant a worker authority beyond the approved scope.

Enforce [credential isolation](../domain/glossary.md#agent-traces--credentials): keep reusable service credentials outside the reach of people and agents inside the workspace. Mediate authentication to intended services and scope permissions to the authorized operations.

## Consequences

- Work can proceed without continuous human supervision, but every environment needs independently enforced limits. Some integrations may be unavailable until they can operate within those limits.
- A compromised agent has fewer opportunities to affect unrelated work. It can still misuse an allowed operation, so granting access to a service requires considering what that service lets the agent do.
- Keeping credentials out of the workspace reduces disclosure risk. Keep [agent traces](../domain/glossary.md#agent-traces--credentials) private: tool results can contain other sensitive data.

## Revisit when

Reconsider the boundary if an allowed action can affect resources outside the authorized task or if required work cannot be performed within the limits.
