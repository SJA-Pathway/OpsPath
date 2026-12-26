# Contributing to OpsPath

Thanks for helping with OpsPath. Contributing is free and open to everyone. The tools run in your browser, and the library in `lib/` is plain ES modules with tests in `test/`.

## Before you start

1. Pick an open task from the task board or the GitHub issues.
2. Check that no open pull request already covers the same task.
3. Comment on the issue to claim it, so two people do not do the same work.

## Local setup

You need Node 20 or newer. There are no runtime dependencies to install for the library and its tests.

```bash
git clone https://github.com/SJA-Pathway/OpsPath.git
cd OpsPath
npm test
npm run verify
```

Run the site locally only if your change touches `site/`, and follow the site instructions in the README for that part.

## Branch naming

Fork the repository, then create a branch in your fork named after the task:

```text
feat/<task-id>-short-name
```

For example, `feat/ops-093-contributing`. Documentation only branches can use `docs/<task-id>-short-name`.

## Making your change

- Keep the pull request focused on one task.
- Put shared logic in `lib/` as plain ES modules, and add or update tests in `test/` when behaviour changes.
- Use fictional sample data in examples, tests, and templates. Never add real secrets, tokens, or customer data.
- Set the task `status` to `done` in `tasks.json` in the same pull request. If you change any task text, also run `npm run issues` so `issues.json` stays in sync.
- Update the README or other docs when your change is user facing.

## House rule: no hosted CI

Verification is local on purpose. Do not add hosted CI workflow files. Run the checks on your own machine before you push:

```bash
npm test
npm run verify
```

Say in the pull request which commands you ran and whether they passed. If a check fails for a reason unrelated to your change, say so plainly instead of hiding it.

## Opening a pull request

1. Push your branch to your fork.
2. Open a pull request against `main` in `SJA-Pathway/OpsPath`.
3. Link the issue, for example with `Closes #93`, and name the task id in the description.
4. Explain what changed, how you checked it, and anything a reviewer should look at closely.
5. Respond to review feedback with follow up commits on the same branch.

## Getting help

If a task is unclear, ask on the issue before you build the wrong thing. Small, well tested changes are easier to review and merge than large ones.
