# DR-0006: Contain agent execution through infrastructure

## Context

An agent can misinterpret a request or act on untrusted material. For example, a research agent might follow instructions on a web page to deploy software. Hiding the deployment tool does little if the agent can run the same operation through a shared shell or persuade another agent that the operator approved it. Neither instructions nor a person watching the session can reliably prevent the action.

## Decision

Assume any agent, including an orchestrator, may be compromised. Enforce the **principle of least privilege** through infrastructure: restrict each agent, workspace and worker to the data, tools, services, actions and resources needed for its authorized task. Apply these limits to interactive and autonomous work, including spawned agents and generated code.

Enforce each agent’s limits even in a shared workspace. Agents cannot expand their own permissions or grant a worker authority beyond the approved scope.

Agents may pass work to one another within those limits. A handoff neither expands permissions nor proves approval. When an action requires human approval, the system must independently verify that the approval covers that action. An agent’s claim is not enough.

Enforce [credential isolation](../domain/glossary.md#agent-traces--credentials): keep reusable service credentials outside the reach of people and agents inside the workspace. Mediate authentication to intended services and scope permissions to the authorized operations.

## Consequences

- Agents can collaborate without giving each one the combined permissions of the group. If a shared environment cannot enforce those limits, the affected work must wait. Separate environments may be necessary, and some integrations may be unavailable.
- A compromised agent has fewer opportunities to affect unrelated work. It can still misuse an allowed operation, so granting access to a service requires considering what that service lets the agent do.
- Keeping credentials out of the workspace reduces disclosure risk. Keep [agent traces](../domain/glossary.md#agent-traces--credentials) private: tool results can contain other sensitive data.

## Revisit when

Reconsider the boundary if an allowed action can affect resources outside the authorized task or if required work cannot be performed within the limits.
