---
name: update-versions
description: Use when asked to update tools defined in .devcontainer/, bump a version pin, or select the latest release for future builds. Change the rebuild recipe only.
---

Never install or upgrade tools on the host or in the running container. Edit only the rebuild recipe under `.devcontainer/`; leave rebuilding to the user.

1. **Find the version selector.** For named tools, update only those requested. For “update all tools,” discover them from `.devcontainer/`. Follow feature options, image definitions, and installer scripts to the setting that selects each tool's release, not the version of its installer.
2. **Update the recipe.** Honor an explicit target. For “latest,” resolve the release from the tool's authoritative distribution source without installing it. Preserve pinning and integrity checks for all supported platforms. Change checksums or lock entries only for artifacts that change. If a required value cannot be verified, report the blocker rather than guessing.
3. **Check the diff.** Confirm the recipe selects the target release and report what changed for the next build. The running version is out of scope.
