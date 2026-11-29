# Spaces

## Stack

- **Runtime / package manager:** Bun
- **Language:** TypeScript (strict)
- **Client:** React + Vite, TanStack Router (file-based) + TanStack Query
- **UI:** Tailwind CSS + shadcn/ui, Lucide icons
- **Server:** Hono, typed client via Hono RPC
- **Validation:** Zod (schemas shared by client and server)

## Getting started

```sh
bun install
bun run dev        # Hono API on :3000 + Vite on :5173 (proxies /api)
```

Open http://localhost:5173, and the hardware simulator at http://localhost:5173/sim/.
Set `PORT` (API) and `VITE_PORT` (client) to run a second copy side by side.

## Scripts

| Command         | What it does                                             |
| --------------- | -------------------------------------------------------- |
| `bun run dev`   | Runs API and client dev servers together                 |
| `bun run build` | Builds the client into `dist/`                           |
| `bun run start` | Serves the API and the built client from one Bun process |
| `bun run lint`  | Oxlint with `@cloudflare/oxlint-config`                  |
| `bun check`     | Type check (built into Bun)                              |
| `bun fmt`       | Format (built into Bun)                                  |

## Layout

```
server/app.ts          Hono routes; exports AppType for the RPC client
server/index.ts        Bun entry; serves dist/ in production
src/routes/            TanStack Router file routes (/ redirects to /login)
src/lib/api.ts         Typed Hono RPC client
src/lib/auth-schema.ts Zod schemas shared with the server
src/components/ui/     shadcn/ui components
src/lib/device-protocol.ts  Contract between hardware gateways and Spaces
server/devices.ts      Device hub: gateway socket, device API, live feeds
sim/                   Hardware simulator (stands in for real spaces; see sim/README.md)
```

> Auth is a stub for now: `POST /api/auth/login` validates input and echoes the user back.
