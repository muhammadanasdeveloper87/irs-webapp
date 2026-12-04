# IRS Admin

IRS Admin is a Next.js application using the App Router, React, TypeScript, and Tailwind CSS.

## Requirements

- Node.js supported by Next.js 16
- npm

## Local development

```sh
npm ci
npm run dev
```

The development server is available at `http://localhost:3000`.

## Lint and production

```sh
npm run lint
npm run build
npm start
```

Run `npm run build` before `npm start`; the latter starts the production Next.js server. Deploy the application using a Next.js-compatible Node.js host. This project does not currently define a test script.

## Demo sign-in

The shared sign-in screen uses the demo accounts in `src/data/users.json`:

| Username | Password | Portal |
| --- | --- | --- |
| `adminUser` | `password123` | Admin |
| `clientUser` | `password123` | Client |
| `custodianUser` | `password123` | Custodian |

Admin screens remain at their original paths. Client screens use `/client/...`, and custodian screens use `/custodian/...` so routes shared by the separate projects remain available to both roles. These credentials and browser-side checks are for demo use only, not production authentication.

## Stack

Next.js 16, React 19, TypeScript, Tailwind CSS 4, Redux Toolkit, React Redux, Axios, React Hook Form, and ExcelJS.
