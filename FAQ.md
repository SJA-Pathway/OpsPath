# Frequently asked questions

## What is OpsPath?

OpsPath is a collection of deployment, migration, CI and CD, and monitoring templates for modern serverless stacks.

## Is OpsPath a hosted service?

No. It is a template and tooling repository that you adapt for your own project and cloud account.

## Where should I start?

Start with the README, then browse the templates folder for the stack closest to yours. The lib and scripts folders contain supporting code, and the test folder shows expected behaviour.

## How do I configure a template?

Copy the example environment file to your local environment file and fill in your own values. Never commit real secrets, tokens, or production credentials.

## Can I use only one template?

Yes. The templates are meant to be adopted piece by piece, so you can start with deployment or monitoring and add the rest later.

## What should I include in a bug report?

Include the template name, your cloud provider, the command you ran, the full error message, and the relevant configuration with secrets removed.

## Where can I get help?

Search existing issues first. If your question is about a cloud provider limit or permission error, include the provider error code as well.
