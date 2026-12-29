# Can one project lose read access without interrupting another?

29 December 2026 · Follow-up to the [machine grant exercise](2026-12-27-roam-grants.md). A person investigating a repository may need to read one file before deciding whether to build anything. We wanted to distinguish access to that file from permission to read other projects or run their code.

The December 27 working account describes two different synthetic checks. This entry summarizes that account, not a new run or an independent examination of the underlying records.

Before trying the read-only connector, the team predicted it would read an assigned synthetic file, refuse a write and might still send an out-of-scope request to the host. The assigned read worked. Cross-project requests reached the simulated host, which rejected them, but a public fixture outside the assignment was readable. That supported the concern about scope. The team then added a repository check before dispatch. The later worker checks reported write refusals; they do not by themselves establish the original connector’s behavior.

| What was exercised | What the team reported | What that leaves open |
| --- | --- | --- |
| A repository connector against a simulated host | Limiting operations to reads still allowed a read of a public fixture outside the assigned repository. Checking the assigned repository before dispatch prevented the extra request. With one grant withdrawn, a different worker could still read its own file. | A simulated host cannot demonstrate revocation at the real provider. |
| Disposable containers with a simulated connector | The strict check stopped before any request: the worker listed unexpected network interfaces, all down. In a separate diagnostic with networking configured off, the fixture reported five expected reads and 43 refusals across three projects. After withdrawing one project's access, the other two could still read. | Matching responses do not prove there was no other path to the service. The diagnostic did not pass the original network check. |

For authorized follow-up, compare the December 27 connector and worker checks with the operator's second container probe, keeping its initial stop separate from the diagnostic. No real client repository was tested. Neither setup combined real provider access, a deployed controller and independently enforced worker isolation.

**Next decision:** can we offer discovery without granting build access? Keep the allowed read, an unrelated public repository and withdrawal of one grant as separate cases. Use a synthetic service known to be reachable from an authorized control, then test the prohibited path independently of the connector. If the control cannot reach it either, we haven't demonstrated a denial. Do not treat a list of interfaces or an agent's voluntary refusal as [enforcement](../../decisions/0006-contain-agent-execution-through-infrastructure.md).
