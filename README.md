# Open Mike

**A visible, screen-share-compatible desktop AI practice companion powered by OpenRouter.**

Open Mike is a cross-platform Electron app for learning, mock interviews, coding practice, understanding on-screen material, and getting help with your own desktop work. You can submit a screenshot or speak through the microphone; replies appear in the app's visible windows.

> Open Mike is intentionally visible. It does not hide its windows from screen sharing or recording, disguise its process, or evade monitoring. Use it for preparation and practice. Do not use it to misrepresent unauthorised AI assistance in a live hiring assessment or interview.

## Features

- OpenRouter Chat Completions API with streaming responses.
- Default model route: `openrouter/free` (free models, subject to OpenRouter limits and availability); requests prefer low first-token latency where supported.
- Screenshot questions use a resized JPEG image to reduce upload time and are routed to a vision-capable model when available.
- Optional local Whisper (`base` by default) or Azure Speech transcription.
- Conversation context, coding-language preferences, and visible desktop windows.
- Windows, macOS, and Linux packaging through GitHub Actions.

## What it does not do

OpenRouter provides model inference; it does not itself give an app control of your computer. This version does **not** execute arbitrary shell commands, edit files, click through other apps, or run autonomous laptop tasks. Any future computer-action feature should be limited to user-selected workspaces, show exactly what it will change, and request confirmation before taking an action.

## Download

Installers are published from the [Open Mike Releases page](https://github.com/michaelmuchemi33-design/open-mike/releases). Choose the Windows `.exe`, macOS `.dmg`/`.zip`, or Linux `.AppImage`/`.deb` asset for your system. Source code is also available from the repository's Code menu.

## Quick start

1. Install Node.js 24 LTS or newer.
2. Clone the repository and install dependencies:

   ```bash
   git clone https://github.com/michaelmuchemi33-design/open-mike.git
   cd open-mike
   npm ci
   ```

3. Copy `env.example` to `.env` and add your OpenRouter key:

   ```env
   OPENROUTER_API_KEY=your_openrouter_api_key_here
   OPENROUTER_MODEL=openrouter/free
   ```

   Create a key at [OpenRouter API Keys](https://openrouter.ai/keys). The free router selects a currently available free model; free usage is rate-limited and model availability can change. Check [OpenRouter free models](https://openrouter.ai/collections/free-models/) for current options and limits.

4. Start the app:

   ```bash
   npm start
   ```

The Settings window also lets you save the key without editing `.env`. The key is stored locally in the app's environment configuration; do not commit `.env` or share your key.

## Build locally

```bash
npm run build:win     # Windows
npm run build:mac     # macOS
npm run build:linux   # Linux
```

The GitHub Actions release workflow builds platform installers when a `v*` tag is pushed.

## Privacy

When you submit a screenshot or use cloud speech, the selected content is sent to the configured provider for processing. Do not submit passwords, private keys, confidential customer data, or content you are not allowed to share with an external service. Local Whisper transcription remains on-device; OpenRouter model inference is a network request.

## Upstream and license

Open Mike is a fork of [TechyCSR/OpenCluely](https://github.com/TechyCSR/OpenCluely). Upstream notices and the original license are retained in this repository. This fork changes the AI provider to OpenRouter and removes screen-capture evasion behavior.
