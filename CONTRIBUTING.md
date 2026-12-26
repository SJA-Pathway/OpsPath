# Contributing to OpsPath

Thanks for contributing. OpsPath is a set of deployment, migration, CI/CD and monitoring templates for serverless stacks, with a small library and test suite around them. This guide expands the five steps in the [README](README.md). If anything here disagrees with the README, the README wins and this file needs a fix.

By contributing you agree to follow the project's code of conduct. Be respectful in issues, reviews and commit messages.

## The five steps

1. **Claim a task.** Comment on the issue with the task id, for example `Claiming OPS-093`, and a short note on your approach. One task per pull request.
2. **Branch.** Create a branch named `feat/<task-id>-<short-slug>`, for example `feat/ops-093-contributing`. Use `fix/` for bug fixes and `docs/` for documentation only changes.
3. **Build the smallest complete change.** Match the style of the files around yours. Templates stay generic: no real account ids, hostnames, tokens or customer data, only placeholders.
4. **Verify locally.** Run `npm run verify` and paste the real result into your pull request, including failures.
5. **Open the pull request.** Link the issue, explain what changed and why, and mark the task `done` in `tasks.json` in the same pull request.

## Setup

You need Node.js 20 or newer. There are no runtime dependencies to install for the library and tests.

```bash
git clone https://github.com/SJA-Pathway/OpsPath.git
cd OpsPath
npm run verify
```

If `npm run verify` fails on a clean checkout, that is a bug. Open an issue with your Node version and the full output before starting your change.

## What `npm run verify` does

`npm run verify` is the single gate for this repository. It runs the test suite in `test/`, which covers the library in `lib/` and checks that templates and task metadata stay consistent, for example that every task in `tasks.json` is well formed.

Run it before you push, and again after resolving review comments. A pull request that cannot show a verify result, or that shows a failing one without explanation, will be asked to fix that first.

## House rule: no hosted CI

This project deliberately has no hosted CI. There is no GitHub Actions workflow to catch mistakes for you, and adding one is out of scope unless a task explicitly asks for it.

That makes local verification part of the contribution, not an optional extra:

- Run `npm run verify` yourself and paste the output.
- If you cannot run it, say so plainly in the pull request and explain why.
- Reviewers may ask you to re-run it after changes. That is the gate working as intended, not a formality.

## Branch naming

```text
feat/<task-id>-<short-slug>    new templates, library features
fix/<task-id>-<short-slug>     bug fixes
docs/<task-id>-<short-slug>    documentation only
```

Examples: `feat/ops-093-contributing`, `fix/ops-041-template-placeholder`. Keep the slug short and lowercase, with hyphens between words.

## Claiming a task

Tasks live in `tasks.json` and are mirrored as issues. To claim one:

1. Check the task status is `todo` and nobody else has claimed the issue.
2. Comment on the issue claiming it, with your approach in one or two sentences.
3. Work on a branch named as above.
4. In your pull request, set that task's `status` to `done` in `tasks.json`. Do not change other tasks' statuses.

If you claimed a task and cannot finish it, comment on the issue so somebody else can pick it up. An abandoned claim blocks other contributors.

## Templates

Templates under `templates/` are meant to be copied and adapted. Keep them:

- **Generic.** Placeholders such as `<account-id>` or `example.com`, never real values.
- **Commented.** Explain why a setting exists, not just what it does, especially for anything security related.
- **Safe by default.** Least privilege permissions, encrypted storage and transport, and no public access unless the template's purpose requires it and the README says so.

## Pull requests

- One task per pull request, linked to its issue.
- Describe what changed, why, and how you verified it.
- Include the `npm run verify` output.
- Note anything you did not test or deliberately left out.
- Never include secrets, tokens, real infrastructure identifiers or screenshots containing them.

## Questions

Ask in the issue thread for the task you are working on, with what you tried and the exact error. That keeps the answer where the next contributor will find it.
