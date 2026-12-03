# SCA Coffee Cupping

An interactive Reddit app (**Devvit Web**) for community specialty coffee sensory evaluation following the **SCA (Specialty Coffee Association)** cupping protocol.

Available in **English (`en`)**, **Brazilian Portuguese (`pt-BR`)**, and **Spanish (`es`)**.

## Features

- Create interactive coffee posts for community cupping directly in your subreddit
- Complete 10-attribute SCA cupping sheet (`6.00` to `10.00`, `0.25` step) with automatic defect deductions and score classification
- Consolidated community sensory profile (radar chart, attribute bars, and expandable individual scores)
- Multilingual support: moderators configure the subreddit default language (`en`, `pt-BR`, `es`) in app settings, and users can switch the UI language anytime via the header selector
- Built-in persistence powered by Devvit Redis

## Tech Stack

- **Frontend:** React 19, TypeScript, Tailwind CSS, Vite
- **Backend:** Express, `@devvit/web`, Redis
- **Testing:** Vitest

## Local Development

1. Install dependencies:
   ```bash
   npm install
   ```

2. Create your local config file from the template:
   ```bash
   cp devvit.example.json devvit.json
   ```
   Edit `devvit.json` with your Devvit app name and test subreddit (`dev.subreddit`).

3. Log in to the Devvit CLI:
   ```bash
   npm run login
   ```

4. Start the local dev workflow (client, server, and `devvit playtest`):
   ```bash
   npm run dev
   ```

## Available Scripts

- `npm run dev` — runs client/server builds in watch mode alongside `devvit playtest`
- `npm run build` — builds production bundles (`dist/client` and `dist/server`)
- `npm run type-check` — runs TypeScript type checking for client and server
- `npm test` — runs unit and integration tests with Vitest
- `npm run deploy` — builds production assets and uploads to Devvit

## License

BSD-3-Clause
