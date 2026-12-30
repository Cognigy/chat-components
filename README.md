[![ESLint](https://github.com/Cognigy/chat-components/actions/workflows/lint.yml/badge.svg)](https://github.com/Cognigy/chat-components/actions/workflows/lint.yml)
[![Accessibility](https://github.com/Cognigy/chat-components/actions/workflows/a11y.yml/badge.svg)](https://github.com/Cognigy/chat-components/actions/workflows/a11y.yml)

# Chat Components

This repository contains reusable components Cognigy uses in various of their products in order to render chat-messages such as:

- text messages
- galleries
- quick replies
- buttons
- images

and much more. We aim to use these components in various products such as:

- Cognigy.AI - as part of our Interaction Panel
- Cognigy Insights - as part of the Transcript Explorer
- Cognigy Live Agent - in order to render the Chat history
- Webchat v3 - our new Webchat Widget

## Develop

`npm run dev`

`npm run test:watch`

To inspect progressive Markdown rendering, open the dev server's
`/#streaming-messages` tab (usually `http://localhost:5173/#streaming-messages`).
Choose an example or enter your own Markdown, then select **Replay streaming**.
It sends eight-character chunks every 250 ms with Markdown and progressive
rendering enabled; watch the message while it arrives and compare its finished
output with the editor. The existing message examples appear below the replay
controls. The former `/#streaming-markdown-lab` URL also opens this tab.

### To test in local Webchat v3 build:

1. In /chat-components run `npm ci && npm pack`
2. In /Webchat folder run npm i with the correct relative path and file name, e.g. `npm i ../chat-components/cognigy-chat-components-0.36.1.tgz`

## Release

`npm version patch`
or
`npm version minor`

It will bump the version in `package.json`, commit it and create a git tag.

Push the changes to the GitHub and create a PR.

If the bump fails the dom-compat "FIX_VERSION" guard test, the skip block in
`test/dom-compat.spec.tsx` expects a different release number — see `docs/accessibility.md`.

**After the PR is merged:**

`git push --tags`

This creates the release on GitHub. The tag has to be on a commit of `main`.

Then publish it to npm:

`gh workflow run publish.yml --ref main -f tag=v1.2.3`

The publish job runs in the `npm` environment, which only accepts `main`, and it
refuses a tag that is not on `main`. If a run fails, start it again the same way.
