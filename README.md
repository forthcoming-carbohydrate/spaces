# Claude Spaces

Claude Spaces is an AI workspace for people who own physical spaces. It gives
Claude direct, persistent access to a physical environment, so it can
investigate problems, direct automation, and complete digital work grounded in
what's happening in the room.

This repo holds the capability prediction, the product proposal, and a working
prototype (code name Klaus). The same two documents are pages in the app, at
`/interview/capability` and `/interview/proposal`.

- [Model capability](#model-capability)
- [Product proposal](#product-proposal)
- [Running the prototype](#running-the-prototype)

---

# Model capability

By late 2027, commercially available models will provide zero-shot
intelligence over physical environments. These models will continuously
observe, understand, and reason about the physical world without environment-
or task-specific fine-tuning.

Their core capabilities:

- **Continuous perception:** Consume a live video stream, not uploaded clips or
  single images, and respond in near real time. Developers give the model a
  task, stream video in, and get a stream of outputs back.
- **Persistent world state:** Keep an evolving picture of the environment,
  including recent events and objects briefly out of view.
- **Physical understanding:** Grasp common physical relationships and the
  immediate consequences of actions.

## Why now?

Physical intelligence sits at the confluence of important forces

- **National priority:** The
  [AI Action Plan](https://www.whitehouse.gov/wp-content/uploads/2025/07/Americas-AI-Action-Plan.pdf)
  states that AI "will enable a wide range of new innovations in the physical
  world." The
  [October 2026 robotics proclamation](https://www.whitehouse.gov/fact-sheets/2026/10/fact-sheet-president-donald-j-trump-adjusts-imports-of-robotics-industrial-machinery-and-their-parts-and-components-into-the-united-states/)
  describes robotics and industrial machinery as "indispensable to virtually
  all modern manufacturing."
- **Research feasibility:** Streaming video understanding has become an active
  field, with work from more than 15 labs in 2026. Key results:
  - [Gemini 3.8 Live](https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/guides/gemini-3-8-live)
    (Google, 2026) is generally available and takes a live camera feed at one
    frame per second, responding with sub-second latency.
  - [StreamingTOM](https://arxiv.org/abs/2510.18269) (CVPR 2026) cut the memory
    cache for streaming video 15.7x and halved time to first response, making
    always-on video cheaper.
  - [Cambrian-S](https://arxiv.org/abs/2511.04670) (NYU, 2025) showed that
    training on spatial data adds about 30 points on the VSI-Bench spatial
    reasoning benchmark, and that a memory driven by prediction error
    outperforms proprietary models on long-video spatial recall.
  - [OneStreamer](https://arxiv.org/abs/2610.01762) (NJU and Shanghai AI Lab, 2026) combines streaming perception, time-stamped memory, and deciding when
    to respond in one open 4B model, leading eight streaming benchmarks among
    open models.
  - [V-JEPA 2](https://arxiv.org/abs/2506.09985) (Meta, 2025), trained on over
    1M hours of video, planned robot actions zero-shot in two unseen labs after
    under 62 hours of robot data, though its planning horizon is short.

## Why is this transformative?

Before LLMs, many problems were tractable with traditional machine learning,
but solving them required specialized models, datasets, and engineering teams.
LLMs made zero-shot intelligence widely available across digital domains,
unlocking applications previously considered intractable.

Physical intelligence remains largely in the pre-LLM paradigm. Autonomous
driving, robotics, and industrial vision systems demonstrate sophisticated
physical understanding, but require substantial domain-specific investment.

General-purpose physical intelligence will similarly democratize spatial
awareness and foresight. Rather than engineering bespoke systems, developers
will be able to connect existing cameras and sensors, describe objectives in
natural language, and deploy intelligence into previously unseen physical
environments.

Making intelligence ambiently available in the physical world will
fundamentally expand the scope of work AI can perform, even without the ability
to directly manipulate its surroundings.

## Limitations

- **Quality of service:** Roughly 500 ms end-to-end, since inference is
  cloud-hosted, and about two nines of reliability. Not suited to
  latency-sensitive or mission-critical applications.
- **Short spatial window:** Full spatial context will only fit in a sliding
  window of minutes, almost certainly under an hour. Anything older will depend
  on compression into text, losing spatial detail.
- **Short-horizon physical prediction:** Models will understand the immediate
  consequences of actions, but won't reliably simulate physical dynamics far
  ahead. Foresight comes from patterns over time, not physical simulation.
- **Limited perspective:** Input will initially be one or a few video streams
  at a time. The camera can move, and any lens works, from wide-angle to
  fisheye, but models won't reliably fuse many simultaneous viewpoints into one
  understanding of a space.
- **Vision-based:** Models will take camera video, plus audio and text. Data
  from other sensors, such as lidar, thermal, radar, or vibration, will need
  converting to images or text first.
- **Safety:** Safety concerns will slow initial rollout. Continuous observation
  of physical spaces will need very strong guardrails before broad adoption.

---

# Product proposal

Claude Spaces is an AI workspace for people who own physical spaces. It gives
Claude direct, persistent access to a physical environment, so it can
investigate problems, direct automation, and complete digital work grounded in
what's happening in the room.

Owners connect their existing setup to a persistent workspace: cameras and
other sensors, connected machines, and the tools and MCP servers they already
use (documents, email, suppliers, point of sale). Spaces is the product that
puts [zero-shot physical intelligence](#model-capability) in front of the
people who will get the most out of it first.

## The problem

Running a physical space is mostly noticing: stock running low, a saw left on,
dust building up, a leak under the sink. AI has become fluent in everything
that's written down, but it can't see any of this. The tools owners have today
don't help much:

- **Cameras record but don't understand.** Motion alerts fire on shadows and
  miss what matters. Working out what happened means scrubbing through footage
  by hand.
- **Smart devices are siloed.** Every OEM ships its own app and its own narrow
  automations ("run at 9am"), and none of them shares a picture of the space.
- **Bespoke vision systems only work at scale.** They work, but only for
  operators who can pay for a dataset, a model and an integration team for each
  task.

Meanwhile, the digital work around a space (ordering, logging, scheduling,
customer email, insurance) lives in tools Claude already uses, cut off from
what's happening on the floor.

## Who it's for

**Ideal customer profile:** we want to pair Claude with an invested and
empowered human, someone who owns the outcome for a space and is free to change
how it's run. That's why we start with:

- **Small businesses:** owner-operated workshops, cafés, studios, small retail
  and clinics. One person wears every hat, and the space is the business.
- **Homes:** homeowners and people with private spaces they control, where
  ownership and consent are clear.

These users already own cameras and connected devices, make their own
purchasing decisions, and will put up with a v1. They're the Spaces equivalent
of the software engineer who adopted Claude Code: one person who can reshape
their own work around an agent. We avoid starting in enterprise facilities,
where the buyer isn't the user and every deployment becomes an integration
project.

## What it does

Examples from the prototype's two spaces, a woodshop and an apartment:

- **Investigate.** "Why did air quality spike this afternoon?" Claude checks
  the shop camera's history, sees the table saw ran with the dust collector
  off, and answers with the frames to prove it.
- **Anticipate.** Claude notices a walnut offcut left on the saw table before
  the next cut, or crumbs building up around the kitchen counter, and raises it
  before it becomes a problem.
- **Act.** Claude sends the robot vacuum to the kitchen, or has the bench arm
  clear the offcut, using actions the devices describe themselves.
- **Do the digital work.** Claude reorders sandpaper when the bin looks empty,
  logs hours against a commission, or drafts an insurance claim with photos of
  the leak.

One agent and one conversation cover all four. That's the difference between
Spaces and a smarter camera.

## A compelling v1

v1 supports a narrow set of hardware and a wide range of jobs.

1. **Connect what you already have.** A small gateway (an app on a hub, a mini
   PC or a spare phone) finds cameras and devices on the local network and
   connects them to a Space over a single protocol. Each device announces
   itself along with its actions and their parameters, so Claude can call them
   as tools without any device-specific integration. The prototype's device
   protocol is that contract.
2. **A persistent space.** Each Space keeps a working model of the place:
   areas, devices, notable objects, a timeline of events with frames, and the
   owner's standing notes ("the saw is never left running"). Conversations
   start from this state instead of from scratch.
3. **Ask, and be told.** A chat for questions and delegation, plus proactive
   messages when Claude decides something needs attention, scoped by the
   owner's standing instructions.
4. **Tools beyond the room.** Standard MCP connectors, so things Claude
   observes turn into digital work.
5. **Guardrails by default.** Spaces is read-only until the owner turns on
   actions device by device. Actions that move things or spend money need
   approval until the owner grants more autonomy, and every action goes into an
   audit log with frames attached.

**Not in v1:** our own hardware, safety-critical monitoring (fire, medical,
security response), multi-site enterprise deployments, and on-device inference.

**How we'll know it's working:** weekly active spaces, the share of
Claude-initiated messages that owners act on rather than dismiss, and the
number of distinct jobs per space. Breadth of jobs is the thesis, so it's the
metric that matters most.

## Engineering tradeoffs

- **Continuous video is expensive.** Streaming every frame from every camera
  into a frontier model isn't viable. The gateway runs cheap change detection
  and sends sampled frames and events, and the model decides when it needs a
  closer look (a fresh snapshot, a higher frame rate, another angle). The
  model's proactive agency doubles as our main cost lever.
- **Latency and uptime.** About 500 ms and roughly two nines are fine for
  noticing and assisting, but not for closing a control loop. Devices keep
  their own low-level control: the vacuum navigates itself, so Claude says
  "clean the kitchen," not "turn left."
- **Memory.** Raw footage won't fit in context. Space state is a structured
  summary with pointers back to frames, compacted over time the same way Claude
  Code compacts long sessions.
- **Privacy as architecture.** Frames stay on the gateway unless the model asks
  for them, owners control retention, and nothing leaves the space just to be
  stored.

## Why Anthropic

Guiding principles:

- **Sell intelligence, not point solutions.** Spaces is a general harness, not
  a vertical computer-vision product. Each new job it takes on means more model
  usage, not more product to build.
- **No hardware, and no waiting on OEMs.** It works with devices people already
  own. The device protocol makes it cheap for OEMs to opt in, but nothing
  depends on them doing so.
- **Pair with an empowered human.** Like Claude Code with software engineers,
  Spaces serves a person with a flexible role, not a single job function or
  task.
- **Not a profit center on its own.** The goal isn't plan upgrades for the
  harness. Success is measured in API demand from individuals and especially
  businesses.

There's an enormous product overhang even with today's text and image
intelligence. Spaces exists to create demand for physical intelligence as the
capability arrives, and to pull OEMs, other labs and developers toward a common
way of exposing devices to models, the way MCP did for software tools.
("Standard" is used loosely here. Part of the point of general intelligence is
that it can work without one.)

Trust matters too. A model watching your home or business is a far more
intimate product than a chatbot, and Anthropic's safety posture is a real
advantage when someone is deciding which lab to let in.

## Taken to its full potential

- **An open device protocol.** Any OEM or hobbyist can make a device
  Claude-ready, just as any developer can write an MCP server today.
- **From one space to many.** The same harness can serve a franchise owner, a
  property manager or a school district once trust is established with single
  spaces.
- **Robots are just another device.** As manipulation improves, a Space that
  only watched can start to act, and the relationship and trust between owner
  and agent are already in place.
- **Space as a platform.** Developers build vertical apps (inventory,
  compliance, accessibility) on top of Space state instead of building their
  own perception.

## Risks and safety

- **Surveillance of others.** Employees, guests and neighbors are affected but
  didn't opt in. In v1, owners attest that they control the space, recording is
  visibly indicated, there is no face recognition or tracking of individuals,
  and Claude declines to operate in spaces the owner doesn't control.
- **Automating harm.** Physical actions can hurt people. Approval gates and
  per-device action allowlists come first, and devices keep their own safety
  interlocks.
- **Unexpected events.** Claude will see things nobody asked about, such as
  someone collapsing or a crime in progress. We need a clear policy before
  launch on what Claude surfaces, to whom, and how it avoids implying it's a
  monitoring service.
- **Contested uses.** Some uses are legal but sensitive, such as dynamic
  pricing from foot traffic or scoring employee productivity. We should draw
  these lines in the usage policy up front, not after the press cycle.
- **Over-reliance.** With two nines of uptime, Spaces must never be anyone's
  only smoke detector.

## F.A.Q.

### Why build this within Claude?

Anthropic is a platform company that ultimately sells intelligence. Even
products like Claude Code are intelligence specialized to a domain, and Claude
Code is increasingly less about coding and more a great general-purpose agent
harness with persistence.

Anthropic reached $30B+ in revenue with a few thousand employees by shipping
general solutions, not by selling B2B SaaS. That trend will continue because
general intelligence is broadly applicable. Claude is already that general
intelligence, so physical spaces belong inside the existing Claude ecosystem,
not in a separate product.

### Why not partner with a camera or smart-home OEM?

An OEM partnership would tie Spaces to one vendor's hardware and roadmap, which
is exactly the siloing owners suffer from today. Owners have mixed fleets.
Spaces is valuable because it sees across all of them, and OEMs can still opt
in through the protocol.

---

# Running the prototype

## Stack

- **Runtime / package manager:** Bun
- **Language:** TypeScript (strict)
- **Client:** React + Vite, TanStack Router (file-based) + TanStack Query
- **UI:** Tailwind CSS + shadcn/ui, Lucide icons
- **Server:** Hono, typed client via Hono RPC
- **Validation:** Zod (schemas shared by client and server)
- **Agent:** Claude Managed Agents (`agents/`, `environments/`, `skills/`)
- **Simulator:** three.js + Rapier (see [sim/README.md](sim/README.md))

## Getting started

```sh
bun install
bun run dev        # Hono API on :3000 + Vite on :5173 (proxies /api)
```

Open http://localhost:5173 and sign in with the access code. The hardware
simulator runs inside the app (`/simulation`) and on its own at
http://localhost:5173/sim/.

Environment variables (`.env`):

| Variable               | What it does                                                           |
| ---------------------- | ---------------------------------------------------------------------- |
| `ANTHROPIC_API_KEY`    | Used by the assistant, the new-space wizard and the guidelines check   |
| `SESSION_SECRET`       | Signs session cookies; without it a server restart signs everyone out  |
| `KLAUS_SCRIPTED_SETUP` | `1` runs the new-space wizard and guidelines check on scripted answers |
| `PORT`, `VITE_PORT`    | API and client ports, to run a second copy side by side                |

## Scripts

| Command         | What it does                                             |
| --------------- | -------------------------------------------------------- |
| `bun run dev`   | Runs API and client dev servers together                 |
| `bun run build` | Builds the client into `dist/`                           |
| `bun run start` | Serves the API and the built client from one Bun process |
| `bun run lint`  | Oxlint with `@cloudflare/oxlint-config`                  |
| `bun run test`  | Unit tests (a fake assistant; no API calls)              |
| `bun check`     | Type check (built into Bun)                              |
| `bun fmt`       | Format (built into Bun)                                  |

## Layout

```
server/app.ts               Hono routes; exports AppType for the RPC client
server/index.ts             Bun entry; serves dist/ in production
server/auth.ts              Access-code login and session cookie
server/agent.ts             The space assistant, a Managed Agents session per chat
server/spaces.ts            Spaces, conversations and findings API
server/watcher.ts           Runs the physical model per camera and stores its outputs as findings
server/physical-model.ts    Stands in for the predicted capability by sampling frames for Claude
server/space-mcp.ts         Read-only MCP server for a space
server/gateway.ts           Device hub: gateway socket to hardware
server/devices.ts           Device API and per-device MCP endpoints
server/hardware.ts          Device library: hardware types and their MCP tools
server/setup.ts             New-space wizard API, driven by the agent's new-space skill
src/routes/                 TanStack Router file routes
src/lib/api.ts              Typed Hono RPC client
src/lib/device-protocol.ts  Contract between hardware gateways and Klaus
src/components/ui/          shadcn/ui components
agents/, environments/      Managed Agents resources, applied by CI on merge to main
skills/new-space/           The skill the agent follows in the wizard
policy/                     Klaus Space Guidelines, checked before a space is created
sim/                        Hardware simulator (stands in for real spaces)
```
