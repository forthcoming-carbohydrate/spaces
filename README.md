# Klaus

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
Set `KLAUS_SCRIPTED_SETUP=1` to run the new-space wizard and the guidelines
check on scripted answers instead of the API.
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
src/lib/device-protocol.ts  Contract between hardware gateways and Klaus
server/gateway.ts      Device hub: gateway socket to hardware
server/devices.ts      Device API and per-device MCP endpoints
server/hardware.ts     Device library: hardware types and their MCP tools
server/setup.ts        New-space wizard API, driven by the agent's new-space skill
skills/new-space/      The skill the agent follows in the wizard
policy/                Klaus Space Guidelines, checked before a space is created
sim/                   Hardware simulator (stands in for real spaces; see sim/README.md)
```

> Auth is a stub for now: `POST /api/auth/login` validates input and echoes the user back.
