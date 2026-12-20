# Acceptance Test Spec

Can the domain expert and the implementer read the scenario and agree on what happens in the case that matters? Would the test fail if that promise were broken?

- Use [Cucumber.js](https://github.com/cucumber/cucumber-js) features to illustrate the story’s acceptance criteria with executable examples. A domain expert and an implementer should be able to read a scenario, without opening its step definitions, and agree on what happens in that case.
    - Organize acceptance features by story acceptance criterion (AC). Identify the story and AC so reviewers can find its scenarios directly. If a scenario verifies several ACs, identify them all rather than duplicating it.
    - Use the story’s terms for the same actions and results. When similar cases lead to different outcomes, name the fact that distinguishes them in the scenario.
    - Name each scenario for the behavior it demonstrates. Describe the test method in tags or setup unless the method is itself part of the AC.
    - Make each scenario’s starting state, action or event, and observable outcome clear. Use `Given`/`When`/`Then` by default; a short `Background` may supply shared starting conditions.
    - State the actions and outcomes required by the AC in the feature. Keep test-only verification mechanics in step definitions.
    - When changing acceptance tests, preserve the cases they distinguish for each AC that still applies. A check may be moved, combined, or replaced if the revised suite still fails when the same promise is broken. This applies to scenario setup and shared steps as well as assertions.
    - Use these tests to prove correct functionality
    - These tests must exercise external systems.
- Use internal tests to augment e2e
    - Minimize mocking/stubbing to prevent these tests from cementing
        internal structure and preventing functionality preserving
        structural changes.
