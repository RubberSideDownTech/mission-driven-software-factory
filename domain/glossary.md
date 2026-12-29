# GLOSSARY.md

This glossary defines the **ubiquitous language** used across this software factory so mission contributors, builders, and agents share clear, consistent meanings. Terms are written in plain language first, alongside how they apply in practice.

## Core Loops & Architecture

* **Software Factory:** A system in which agents produce work, check it against stated criteria, and use the findings to correct it. Here the factory also includes the people who choose what is worth testing and interpret the results. Producing a working referral form is not the same as learning whether it helps staff.
* **Domain Model:** The shared meanings, relationships and rules people use to explain how their work fits together. For example, one factory installation can host several mission workspaces. Replacing a development machine does not by itself create a new mission.
* **Factory Release:** An identified combination of the software we build for the factory and the underlying platform it runs on. A new version of either, or both together, makes a different release. For example, two installations can run the same release with different missions. Changing that release is distinct from updating a client application.
* **Delivery Pipeline:** An assembly line that prepares a change, shows whether it is ready and, when authorized, applies it and checks the result. For example, an operator can see that a new factory release passed its tests while the previous one is still running.
* **Continuous Delivery (delivery on command):** Keep software ready to deploy to production on request. For example, an operator can deploy the tested factory release tomorrow without rebuilding it or asking the original developer to finish the job.
* **Continuous Deployment (delivery on green):** Automatically deploy each qualifying change to production once all required checks pass, without a separate deployment command. For example, a passing change reaches the running service even if the operator is away. This builds on continuous delivery. Deploying a feature need not make it visible to users immediately.
* **Factory Installation:** One operating instance of the factory. For example, one installation might support two clients and development of the factory itself, while another serves just one client.
* **Mission Workspace:** The place in an installation where people and agents bring together a mission’s goals, repositories, work and evidence. For example, one client’s workspace can cover both its website and its backend. Grouping work there does not by itself isolate the machines or accounts used to do it.
* **Assembly Line:** A repeatable path from a starting input (the *seed*) to a reviewed piece of work. For example, an experiment brief can start a line that builds a referral form, checks it against the brief, and returns mismatches for correction. That line is one part of the factory, not the whole mission experiment.

* **Outer Loop:** The learning and decision loop that asks *what should we experiment with next?* It synthesizes mission goals, prior evidence, and cross-domain research into testable experiments and updates overall understanding.
* **Inner Loop:** The part of an experiment where agents build and test the software and report what happened. A passing test can show that a form accepts a valid referral; whether the form saves staff time is a separate question for the trial.
* **Lab Notebook:** The record of what the team tried, why, and what happened, including failures. For example, it might show how long intake took in each trial of a shorter form.
* **Compiled Truth:** What the evidence supports so far. Where the lab notebook records each intake trial, compiled truth might say, “The shorter form saved staff time on routine cases; we haven’t tested complex cases yet.”
* **Experiment Brief (or Hypothesis Card):** A concise statement of what we are testing, why now, what small build is needed, what signal will confirm or refute it, when we stop or pivot (*kill criteria*), and what protective limits (guardrails) apply.

## Working with agents

* **Agentic Surface:** An interface where a person and an agent can refer to the same work through shared data. For example, an analyst selects a checkpoint in a report and asks “What happened here?” The agent receives the checkpoint identifier with the question.
* **Control Plane:** The part of a system that coordinates work and tracks its status. For example, it assigns a worker to run a test and records whether a result came back. A report can display that status without controlling the worker.
* **Execution Plane:** The part of a system that carries out assigned work. For example, a worker runs the test and returns the result. If the worker disconnects before reporting, the control plane knows it has no result, not that the test failed.

## Engineering outcomes

* **Correctness:** The software does what was agreed. A grader that records a valid test failure instead of reporting a crash makes that distinction correctly.
* **Maintainability:** Someone can understand, diagnose and safely repair the software. Can a maintainer trace a reported score to its source and check a fix?
* **Evolvability:** We can change what the software does without disproportionate rework or unintended regressions. Can a new assembly line supply results without changing how the lab scores them?

## Story Writing

* **Story:** A small agreement about an observable outcome for a person. For example, a story can specify when a volunteer receives a schedule-change notice without claiming the notice will prevent a wasted trip.

* **Acceptance Criterion (AC):** A story-specific promise a reviewer can test. For example, if a run has no valid verdict, the runner must not launch the next checkpoint.
* **Definition of Done:** The shared quality standard for finished work across stories. Requiring regression tests to pass would be a Done rule; which behavior a particular story adds belongs in its ACs.

## Discovery & Experimentation

* **Arrowsmith Bridge (`A -> B -> C`):** A hypothesis linking two separate areas of knowledge (`A` and `C`) through a connecting mechanism or shared bottleneck (`B`) that neither side has connected yet. For example, software bug reports (`A`) and service referrals (`C`) can both stall when details are missing (`B`). The team could test whether a checklist borrowed from bug reporting reduces referral delays.
* **Target Condition:** A specific, near-term state the team aims to reach through a series of small experiments on the way toward a broader mission goal (from Toyota Kata). For example, routine referrals arrive with enough information for staff to book an appointment without a follow-up call.
* **Kill Criteria:** Conditions the team agrees on before an experiment that tell it when to stop or change course. For example, the team might stop a shorter-form trial if staff can no longer collect information needed to complete a case.
* **Gemba:** Going where the work happens to see it firsthand. A count of referrals sent tells the team how busy a service is; watching a referral from intake to appointment can reveal why someone never receives help.
* **Double-Loop Learning:** Questioning the rule behind the work when results are unexpected. If users keep skipping a form question, rewriting it leaves the rule in place; asking whether staff need that information at all is double-loop learning.

## Regulated Execution & Control

* **Compute:** How the factory performs a piece of work: through code, a model or a person. A single review can combine all three. Who does the work is separate from who can approve the result.
* **Deterministic compute:** Code applies an explicit rule and gives the same result for the same inputs. For example, a check can tell whether a decision record has a Consequences heading.
* **Agentic compute:** A model interprets information to perform a task. For example, it can assess a decision record or investigate what a proposed change would affect. We distinguish two modes of work, not two kinds of model. The same model can do both.
* **System 1 compute:** Agentic compute that makes a bounded judgement from supplied evidence and criteria. For example, Jev can classify a trade-off in a record as explained, mentioned only or absent.
* **System 2 compute:** Agentic compute that investigates a question, deciding what to examine and weighing what it finds. For example, an agent can trace a proposed rule change through several stories and explain which promises conflict with it.
* **Human compute:** Work a person does using their experience and judgement. For example, a domain expert can explain why a rule that fits routine cases breaks down in an emergency.

* **Machine:** A part of an assembly line that does one job. It can be ordinary code, an agent, or a combination. A script that checks headings and an agent that reviews reasoning are both machines.
* **Sensor:** Something that observes the work and reports what it finds so the work can be corrected. A heading check acts as a sensor: it can report that a decision record has no `Consequences` section, but not whether a section with that heading explains a trade-off.
* **Doer:** The role that creates or revises the work. For example, an agent drafting a decision record from its written requirements (the *spec*) is the doer.
* **Reviewer (validator):** The role that independently decides whether the submitted work meets its spec. For example, an agent reviewing another agent’s decision record for missing trade-offs is acting as a validator.
* **Finding:** A review result that connects a requirement to something the reviewer observed. “The spec asks for a trade-off, but the section lists only benefits” points the doer to a mismatch. A finding can also identify a *spec gap* rather than a defect in the work.
* **Harness:** The software that controls a run. For example, a harness can start a check and record its result.
* **Validation handoff:** The point when the doer submits a candidate, such as a proposed decision record, for independent review against its written requirements rather than for feedback on a draft.
* **Validated:** This version of the work passed review against this version of its requirements. A decision record can meet its spec without a human accepting the decision or a trial showing that it helps users. See [DR-0002](../decisions/0002-validate-artifacts-at-handoff.md) for the handoff rules.
* **Spec gap:** A concrete case where the spec does not say enough to determine whether an artifact should pass. A choice deliberately left to the doer is not a gap.

* **Check (`check`):** A [deterministic](#regulated-execution--control) rule applied in code, without a model.
* **Judge (`judge`):** Asks a separate agent to assess one artifact against criteria that need interpretation and cite evidence for its findings. For the same decision record, it can assess whether the `Consequences` section actually explains a trade-off. In the [Lean Software Lexicon](https://leansoftware.ai/lexicon/#validator), this single-artifact role is called a *validator*.

* **Decision Model:** A model that answers a specific question about the evidence it is given, using stated criteria to return a label, a score, or a yes/no answer. For example, a decision model such as Jev can read a decision record and label its discussion of trade-offs as *explained*, *mentioned only*, or *absent*. The reviewer uses the label to assess the record. Approval follows the authority tier.

* **Setpoint:** The value a process aims to reach or maintain. If a build aims for zero failing tests but two tests fail, zero is the setpoint and two is the measured value (the *process variable*). Unlike a target condition pursued across experiments, the setpoint gives each run a value to compare against.
* **Process Variable:** The actual measured state of the system at a given moment (such as test results, build status, or observed behavior).
* **Dead Time:** The delay between a change and the first observable sign of its effect. A shorter form might save time at intake today, but any extra follow-up calls may not show up until next week. Judging the form today would miss that cost.
* **Feedforward:** Acting on what is known before a run to prevent a problem, rather than waiting for the results to show what went wrong. One way to do this is mistake-proofing (*Poka-Yoke*): for example, a form that only offers supported test environments prevents a typo from sending a run to the wrong place.
* **Jidoka (Autonomation with a Human Touch):** A process detecting a problem and stopping itself so a person can investigate. For example, when a required check fails, stopping the release is Jidoka; the alert that shows the reviewer which check failed is the *Andon*.
* **Andon:** A visible signal that something needs attention during a run. For example, an alert can tell a reviewer that testing stopped because the grader did not return a verdict.
* **Oscillation:** A pattern in which the same problems keep returning instead of the work getting closer to done. For example, an agent fixes one failing check but breaks a second, then fixes the second and breaks the first again.

## Agent Traces & Credentials

* **Agent Trace:** A record of what an agent received, did and returned during a run. It can include prompts, replies, tool calls and tool results. For example, a failed request may leave an error message in the trace even if the final reply omits it. Keep traces private.
* **Credential Isolation:** People and agents inside a workspace can use an authenticated service without being able to retrieve its reusable credential. For example, an agent may be able to push a branch without seeing the token. Branch permissions determine where it can push.
* **Host-Bound Secret:** A credential held outside a workspace that infrastructure supplies only to designated hosts. For example, a research tool sends a placeholder in a request header. Infrastructure substitutes the real token for the intended API host but leaves the placeholder unchanged for other hosts.

## Human & Agent Authority

* **Agent IT:** The work people do to equip agents for their tasks. It includes providing identities, tools, access and resources, as well as setting [operating limits](../decisions/0006-contain-agent-execution-through-infrastructure.md). For example, authorizing an agent to run one test server is Agent IT. Starting and stopping that server is the agent’s work.
* **HITL (Human-in-the-Loop):** A mode where humans actively guide and approve steps directly as work proceeds.
* **HNTL (Human-Near-the-Loop):** A mode where an agent works independently but a person reviews key steps. For example, the agent prepares a test run and waits for a reviewer to clear it to start.
* **HOOTL (Human-Out-of-the-Loop):** A mode where an agent can start and finish a task on its own within limits set by people. For example, it can complete that test run without waiting for clearance if no stop condition is triggered.
* **Authority Tier:** A classification (Tier 1 Human-Only, Tier 2 Agent-Drafted / Human-Reviewed, Tier 3 Agent-Autonomous) defining who may edit an artifact and what review is required.