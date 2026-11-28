# OverCaffeinated

OverCaffeinated is a web and mobile app, built with Expo, TypeScript, and React Native, for tracking your caffeine intake and estimating how much caffeine is still in your system.

**The app is in early development.** Right now it is only a project skeleton with a placeholder screen. The tracking features are planned, and their specs are in [docs/features/](docs/features/).

## Not medical advice

The caffeine numbers in OverCaffeinated are estimates from a simplified model. They are not medical advice. Do not use them to decide whether it is safe to consume caffeine.

## Privacy

The planned design is that your data stays on your device. There are no accounts, no sign-in, no sync, and no analytics. These are the project's rules, set out in [docs/constitution.md](docs/constitution.md). No data features exist yet, so there is no data to protect today.

## Run it locally

You need:

- [Node.js](https://nodejs.org) version 24
- [pnpm](https://pnpm.io/installation), the package manager. One way to install it is `npm install -g pnpm`. Check pnpm's installation page for other options. Corepack is no longer bundled with newer Node.js versions, so do not rely on it.

Then run:

```sh
git clone https://github.com/moreno-m2698/OverCaffeinated.git
cd OverCaffeinated
pnpm install
pnpm run web
```

`pnpm run web` opens the app in your browser. The app is built for the web first. iPhone and Android builds come in a later phase.

## Checks

Run these from the project folder:

```sh
pnpm run lint
pnpm run typecheck
pnpm test
pnpm run doctor
pnpm run build:web
```

Use `pnpm run doctor`, not `pnpm doctor`. The plain `pnpm doctor` runs pnpm's own built-in command, not Expo's `expo-doctor` check.

Continuous integration (CI) runs all of these checks on every pull request (PR) and on every push to `main`.

## Telemetry in developer tools

Expo's command-line tools send anonymous usage data unless you set the environment variable `EXPO_NO_TELEMETRY=1`. See [Expo's command-line documentation](https://docs.expo.dev/more/expo-cli/) for details. This applies to the developer tools only, not to the app. CI sets `EXPO_NO_TELEMETRY=1`.

## Contributing

Read [docs/constitution.md](docs/constitution.md) for the project's rules, and [CLAUDE.md](CLAUDE.md) for how work is organized. Every change reaches `main` through a pull request (PR). PRs say which artificial intelligence (AI) tools were used and what they were used for.

## License

OverCaffeinated is released under the MIT License. See [LICENSE](LICENSE).

## Assets

The app icons are placeholders from [Expo's default project template](https://github.com/expo/expo/blob/main/LICENSE), which is released under the MIT License.
