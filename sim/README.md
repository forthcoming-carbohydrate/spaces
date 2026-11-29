# Hardware simulator

Stands in for the physical world during development. In the real product this
folder would not exist: real cameras, sensors and robots would connect to Klaus
instead. Nothing in `src/` imports from here, and the simulator only reaches
Klaus through the device protocol.

It is a separate page in the same Vite build: open `/sim/` alongside the app.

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
60 Hz. Both spaces keep running while you look at the app in another tab
(a worker timer drives the loop when `requestAnimationFrame` is paused).

- **Arm** (`devices/arm.ts`): analytic IK with the tool pointing down; grasps
  across an object's narrow side, carries it as a kinematic body, and places it
  by ray-casting for the surface below, so stacking works.
- **Vacuum** (`devices/vacuum.ts`): a velocity-driven physics body. It plans on
  an occupancy grid built by probing the physics world (`engine/nav.ts`), so
  anything with a collider is an obstacle. It cleans rooms in lanes, picks up
  crumbs and returns to its dock.
- **Cameras** render 640×360 frames at about 6 fps. These are JPEG-encoded and
  streamed through the gateway.

## Protocol

`src/lib/device-protocol.ts` is the contract. Each scene's gateway
(`engine/gateway.ts`) opens a WebSocket to `/api/gateway`, announces its devices
(with serial number, firmware and self-describing actions), streams state and
camera frames, and runs the actions Klaus sends down. The cloud side lives in
`server/gateway.ts`, which keeps the latest frame per camera.

Klaus matches gateway devices to stored devices by id, and exposes each one as
an MCP server for its type in the device library (`server/hardware.ts`):

```
GET  /api/devices/:deviceId/status            online, device info, tools
POST /api/devices/:deviceId/tools/:tool       {args}
ALL  /api/devices/:deviceId/mcp               MCP (streamable HTTP)
```

```sh
curl -X POST localhost:3000/api/devices/vacuum/tools/clean \
  -H 'content-type: application/json' -d '{"args":{"room":"Kitchen"}}'
curl -X POST localhost:3000/api/devices/arm/tools/pick \
  -H 'content-type: application/json' -d '{"args":{"object":"walnut"}}'
```

## Assets

Models and textures are CC0 from [Poly Haven](https://polyhaven.com). They are
fetched and packed (meshopt + WebP, scaled to real-world size) by:

```sh
bun run sim/tools/fetch-assets.ts
```

The robot arm, vacuum, dock, table saw, kitchen and sensors are modelled in code.
