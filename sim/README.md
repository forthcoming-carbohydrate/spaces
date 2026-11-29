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

`src/lib/device-protocol.ts` is the contract. Each space's gateway
(`engine/gateway.ts`) opens a WebSocket to `/api/gateway`, announces its devices
(including self-describing actions), streams state and binary camera frames, and
runs the actions Klaus sends down. The cloud side lives in `server/devices.ts`:

```
GET  /api/spaces/:spaceId/devices
POST /api/spaces/:spaceId/devices/:deviceId/actions/:action   {args}
GET  /api/spaces/:spaceId/devices/:deviceId/snapshot.jpg
WS   /api/spaces/:spaceId/live
```

```sh
curl -X POST localhost:3000/api/spaces/home/devices/vacuum/actions/clean \
  -H 'content-type: application/json' -d '{"room":"Kitchen"}'
curl -X POST localhost:3000/api/spaces/workshop/devices/arm/actions/pick \
  -H 'content-type: application/json' -d '{"object":"walnut"}'
```

## Assets

Models and textures are CC0 from [Poly Haven](https://polyhaven.com). They are
fetched and packed (meshopt + WebP, scaled to real-world size) by:

```sh
bun run sim/tools/fetch-assets.ts
```

The robot arm, vacuum, dock, table saw, kitchen and sensors are modelled in code.
