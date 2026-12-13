# Amplify build record

I used the AWS Agent Toolkit for this project with Codex. The CLI output in [install.txt](install.txt) records the installation. The agent read version 3 directly from disk during the original build, including getting-started.md, core-app.md and deployment-deploy.md.

## Where it changed the build

- The Amplify Gen 3 configuration uses a clean Node 24 build and serves only dist. The output separates public files from tests, source, and installation evidence.
- The static target needs no server adapter. Share links use a fragment on the same root document, which keeps routes independent of hosting rewrites. The static preview needs no login. Versions 2 and 3 include a separate Node review service that binds to loopback and enforces individual memberships. This service is excluded from the public build output.
- The deployment source includes tests so the remote build can run them. The .amplifyignore file excludes documentation. The public build uses a content security policy inside the page.
- The local build tests before creating the deployable files. The deployment checklist uses an account and region check before creating any app and takes the public URL from actual CLI output.

Version 3 retains the original installation transcript. The video shows version 3.0 with 35 tests. Version 3.1 runs 43 tests in five files before assembling dist/index.html. See the [verification notes](verification.md). The QR encoder is embedded in the browser bundle. The push provider and private account store stay server-side.

The installation record is evidence of toolkit use, separate from live hosting. See the [official deployment guide](https://docs.aws.amazon.com/amplify/latest/userguide/deploy-with-ai-agents.html).
