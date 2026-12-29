---
verified_against:
    v1: 'fb0515a6d97b5ff4c0459bcd265273ef90eb4d58'
    v2: 'eca1d12a43082c2e7ff6f5ffdf15e2474afa7090'
---

![Platform Experience header](https://github.com/Adyen/adyen-platform-experience-web/assets/7926613/18094965-9e01-450e-8dc9-ea84e6b22c2b)

# Adyen Platform Experience

[![npm](https://img.shields.io/npm/v/@adyen/adyen-platform-experience-web.svg)](https://www.npmjs.com/package/@adyen/adyen-platform-experience-web)

Use Adyen Platform Experience components to build interactive dashboards tailored to the needs of your platform customers.

## Contributing

We welcome contributions. Fork the repository, create a branch from `develop`, and open a pull request against `develop`.
See our [contribution guidelines](CONTRIBUTING.md) for details.

## Requirements

To test your integration against the Adyen API, you need an [Adyen test account](https://www.adyen.com/signup) and an [API key](https://docs.adyen.com/development-resources/api-credentials/).
You can explore [mocked stories in Storybook](#development) without credentials.

## Installation

Install the SDK in your application with [pnpm](https://pnpm.io/installation):

```sh
pnpm add @adyen/adyen-platform-experience-web
```

Import `AdyenPlatformExperience` and the components you need as named exports. Import the stylesheet once in your application entry point:

```js
import { AdyenPlatformExperience, TransactionsOverview } from '@adyen/adyen-platform-experience-web';
import '@adyen/adyen-platform-experience-web/adyen-platform-experience-web.css';
```

## Development

Use Node.js 24 and pnpm 11 to match the versions used in CI.

Clone [this repository](https://github.com/Adyen/adyen-platform-experience-web) or your fork. From the repository root, install dependencies:

```sh
pnpm install
```

Copy the [environment template](envs/env.default) to `envs/.env` using the command for your shell.

**macOS or Linux**

```sh
cp envs/env.default envs/.env
```

**Windows Command Prompt (cmd.exe)**

```bat
copy envs\env.default envs\.env
```

For mocked stories, leave the defaults unchanged. For stories that call the Adyen test API, set `API_KEY` and `SESSION_ACCOUNT_HOLDER` in `envs/.env` to your test API key and account holder ID.

Start Storybook and the TypeScript watcher:

```sh
pnpm start
```

Open [http://localhost:3030](http://localhost:3030) in your browser.

## See also

-   [Documentation](https://docs.adyen.com/platforms/components-overview/)
-   [API Explorer](https://docs.adyen.com/api-explorer/)

## Support

To report a bug or request a feature, [open a GitHub issue](https://github.com/Adyen/adyen-platform-experience-web/issues/new/choose).
For other questions, [contact Adyen Support](https://help.adyen.com/en_US/contact).

## License

Adyen Platform Experience is available under the [MIT license](LICENSE).
