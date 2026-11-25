# Agent Instructions

## OpenSpec CLI: always invoke via npx

Do not assume the `openspec` CLI is installed globally. Do not use `npx openspec` either: the bare npm package name `openspec` is an unrelated placeholder (version 0.0.0). Always invoke the scoped package:

```sh
npx -y @fission-ai/openspec@latest <command and args>
```

Examples (the commands in `.agents/skills/openspec-*/SKILL.md` apply verbatim, only the prefix changes):

```sh
npx -y @fission-ai/openspec@latest list --json
npx -y @fission-ai/openspec@latest status --change "add-555-astable-sandbox" --json
npx -y @fission-ai/openspec@latest validate "add-555-astable-sandbox" --json --strict
npx -y @fission-ai/openspec@latest instructions "proposal" --change "<name>" --json
```

Notes:

- The first run downloads and caches the package; later runs start fast.
- If the local Node is older than the CLI's declared `engines` range, npx still runs it but prints `EBADENGINE` warnings; treat them as noise, not failure.
