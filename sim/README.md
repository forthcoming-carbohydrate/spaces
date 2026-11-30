# Hardware simulator

Stands in for the physical world during development. In the real product this
folder would not exist: real cameras, sensors and robots would connect to Klaus
instead. Nothing in `src/` imports from here, and the simulator only reaches
Klaus through the device protocol.

It is a separate page in the same Vite build (`/sim/`). The app runs it in a
hidden iframe for as long as it's open, so the devices are always online, and
shows that same iframe at `/simulation`. A Web Lock keeps it to one simulation
per browser: other tabs wait and take over when the running tab closes. If the
browser lacks something the simulator needs (WebGL 2, a hardware GPU,
WebAssembly, OffscreenCanvas, workers, Web Locks), the app doesn't start it and
says so once per session.

## Spaces

| Space id   | Space     | Devices                                                                                   |
| ---------- | --------- | ----------------------------------------------------------------------------------------- |
| `workshop` | Woodshop  | Bench arm (5-axis, gripper, wrist camera), shop camera, bench camera, air quality monitor |
| `home`     | Apartment | Robot vacuum (lidar nav, front camera), living room camera, kitchen camera, thermostat    |

A third gateway, `outbuildings` (`spaces/outbuildings.ts`), has no scene. It
reports a garage (door opener, freezer thermometer, leak sensor) and a
greenhouse (climate sensor, soil probe, irrigation valve) that aren't in any
Klaus space, so the new-space wizard has hardware to find.

Each space is a three.js scene plus a Rapier physics world, stepped together at
60 Hz. Both spaces keep running while hidden or in a background tab (a worker
timer drives the loop when `requestAnimationFrame` falls behind).

- **Arm** (`devices/arm.ts`): analytic IK with the tool pointing down; grasps
  across an object's narrow side, carries it as a kinematic body, and places it
  by ray-casting for the surface below, so stacking works.
- **Vacuum** (`devices/vacuum.ts`): a velocity-driven physics body. It plans on
  an occupancy grid built by probing the physics world (`engine/nav.ts`), so
  anything with a collider is an obstacle. It cleans rooms in lanes, picks up
  crumbs and returns to its dock.
- **Cameras** take a 640×360 JPEG still when Klaus asks for one. Nothing is
  streamed; the simulator page renders thumbnails only while it's on screen.

## Protocol

`src/lib/device-protocol.ts` is the contract. Each scene's gateway
(`engine/gateway.ts`) opens a WebSocket to `/api/gateway`, announces its devices
(with serial number, firmware and self-describing actions), sends state changes,
and answers the actions and camera captures Klaus sends down. The cloud side
lives in `server/gateway.ts`.

Klaus matches gateway devices to stored devices by id, and exposes each one as
an MCP server for its type in the device library (`server/hardware.ts`):

```
GET  /api/devices/:deviceId/status            online, device info, tools
POST /api/devices/:deviceId/tools/:tool       {args}
ALL  /api/devices/:deviceId/mcp               MCP (streamable HTTP)
```

Every API route except `/api/auth/login` needs the session cookie that login
sets, so sign in first with the access code:

```sh
curl -c cookies.txt -X POST localhost:3000/api/auth/login \
  -H 'content-type: application/json' -d '{"accessCode":"<access code>"}'
curl -b cookies.txt -X POST localhost:3000/api/devices/vacuum/tools/clean \
  -H 'content-type: application/json' -d '{"args":{"room":"Kitchen"}}'
curl -b cookies.txt -X POST localhost:3000/api/devices/arm/tools/pick \
  -H 'content-type: application/json' -d '{"args":{"object":"walnut"}}'
```

## Assets

Models and textures are CC0 from [Poly Haven](https://polyhaven.com). They are
fetched and packed (meshopt + WebP, scaled to real-world size) by:

```sh
bun run sim/tools/fetch-assets.ts
```

The robot arm, vacuum, dock, table saw, kitchen and sensors are modelled in code.
