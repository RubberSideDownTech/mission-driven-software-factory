# Architectural Specs

- TypeScript/Bun
- Follow functional core/imperative shell architecture
- Use type system to:
    - represent domain concepts in type signatures
    - make illegal states unrepresentable
- For executable acceptance examples and their supporting tests, see [acceptance_test_spec.md](acceptance_test_spec.md).

## Type checking

Each TypeScript component must enable `"strict": true` in its `tsconfig.json` and include all its TypeScript implementation and test files. Run [`bun check --no-script`](https://bun.com/docs/runtime/check) from each affected component directory as a required regression check before story review. Type errors block advancement even when runtime tests pass.

## Self-describing command-line tools

A first-time operator, human or agent, must be able to start with `--help`, construct a valid command and interpret its result without reading source code, repository documentation or prior conversations.

Every CLI must exit successfully on `--help` without requiring operational inputs or credentials, starting the operation or changing its state. Help may direct the operator to more specific help or discovery commands within the CLI.

| Operator question | What the CLI must explain |
| --- | --- |
| What does this do? | The purpose, prerequisites and any consequential side effects, such as starting a paid worker. |
| How do I run it? | Usage, required and optional inputs, their meanings, formats and defaults where applicable, and at least one concrete supported invocation. |
| Which values can I use? | List valid choices or show how to discover them through the CLI. For example, naming a required assembly-line ID without a way to find compatible lines is insufficient. |
| What do I get back? | What the command prints or saves and where to find any retained outputs. |
| How do I know what happened? | Exit codes and how to distinguish an operational failure from a completed operation with an unfavourable result, when those outcomes differ. |

### Exit status

Following the [Unix shell convention](https://www.gnu.org/software/bash/manual/html_node/Exit-Status.html), zero signals success. The factory uses these defaults for normal exits:

| Code | Meaning | Example |
| --- | --- | --- |
| `0` | The requested operation completed, even if the result was unfavourable. | The grader returned a valid verdict reporting failed tests. |
| `1` | The operation failed to complete. | The grader crashed before returning a verdict. |
| `2` | The invocation was invalid. | A required argument was missing. |

A tool may use a nonzero status for a completed domain outcome when its contract explicitly calls for it, as [GNU grep](https://www.gnu.org/software/grep/manual/html_node/Exit-Status.html) does for no match. Document the mapping in `--help` and keep that status distinct from errors. Do not assign `126`, `127` or `128` and above to application outcomes; leave them for shell and signal reporting.

### Review

- Run `--help` without operational configuration or credentials. Verify exit `0` and that no operation started or changed state.
- In a configured test environment, use only the advertised CLI guidance to select valid inputs and run the example. For a new operator-facing CLI, use the [story’s agreed invocation](../stories/story_spec.md#shared-writing-and-review-contract).
- Exercise an invalid invocation and an operational failure separately. If the operation can complete with an unfavourable result, exercise that case too.

For every case, including the successful example, compare the exit status, output, saved file locations and side effects with the help. Verify that the operator can distinguish an unfavourable result from an operational failure.