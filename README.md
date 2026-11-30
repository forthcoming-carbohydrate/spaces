# Klaus Spaces

Klaus Spaces is an AI workspace for people who own physical spaces. It gives
Klaus direct, persistent access to a physical environment, so it can
investigate problems, direct automation, and complete digital work grounded in
what's happening in the room.

This repo holds the capability prediction, the product proposal, and a working
prototype.

- [Model capability](#model-capability)
- [Product proposal](#product-proposal)

---

# Model capability

By late 2027, commercially available models will provide zero-shot
intelligence over physical environments. These models will continuously
observe, understand, and reason about the physical world without environment-
or task-specific fine-tuning.

Their core capabilities:

- **Continuous perception:** Consume a live video stream and provide outputs
  in near real time.
- **Persistent world state:** Keep an evolving picture of the environment,
  including recent events and objects briefly out of view.
- **Physical understanding:** Grasp common physical relationships and the
  immediate consequences of actions.

## Why now?

Physical intelligence is a widely understood limitation of current AI models,
and an area of heavy investment from research, venture funding, and national
priority standpoints.

**Research feasibility:** Streaming video understanding has become an active
field, with work from more than 15 labs in 2026. Key results:

- **Commercial continuous perception:**
  [Gemini Robotics-ER 2 Streaming](https://ai.google.dev/gemini-api/docs/models/gemini-robotics-er-2-streaming-preview)
  (Google, July 2026 preview) is a commercial API model that takes a live
  camera stream for the length of a robot task and revises its plan as it
  watches.
- **Continuous perception at viable cost:**
  [StreamingTOM](https://arxiv.org/abs/2510.18269) (CVPR 2026) showed the
  memory cost of watching video can be held fixed instead of growing with every
  frame, so a model can watch all day.
- **Persistent world state:** Researchers are now building shared evaluations
  for memory in streaming video, which happens once enough groups are working
  on the same problem. Four were released between September and November 2026:
  [APM-Bench](https://arxiv.org/abs/2609.37559),
  [WorldMemBench](https://arxiv.org/abs/2610.19063),
  [ProSpace](https://arxiv.org/abs/2611.25865), and
  [MemInStream](https://arxiv.org/abs/2611.15640). They test whether models
  recall objects after they leave view, keep events consistent over time, and
  carry memory across sessions.
- **All three in one model:** [OneStreamer](https://arxiv.org/abs/2610.01762)
  (NJU and Shanghai AI Lab, 2026) showed streaming perception, time-stamped
  memory of past events, and deciding when to speak can be trained into a
  single model, leading open models on eight streaming benchmarks.
- **Physical understanding:** [V-JEPA 2](https://arxiv.org/abs/2506.09985)
  (Meta, 2025) learned physical dynamics from video well enough to plan robot
  actions zero-shot in labs it had never seen, with under 62 hours of robot
  data, though only over short horizons.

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
fundamentally expand the scope of work AI can perform.

## Limitations

- **Quality of service:** Cloud-hosted, with the same QoS issues as current
  cloud models. ~500 ms latency and <99.9% uptime. Not suited to
  latency-sensitive or mission-critical applications.
- **Safety:** Continuous observation of physical spaces requires very strong
  guardrails before broad adoption, slowing initial rollout.
- **Short spatial window:** Full spatial context fits only in a sliding window
  of minutes, under an hour. Older context is compressed into text and loses
  spatial detail.
- **Short-horizon physical prediction:** Understands the immediate
  consequences of actions. No reliable simulation of physical dynamics far
  ahead; foresight comes from patterns over time.
- **Limited perspective:** One or a few video streams at a time. Moving cameras
  and any lens, wide-angle to fisheye, are supported. No reliable fusion of
  many simultaneous viewpoints into one understanding of a space.
- **Vision-based:** Camera video, audio, and text only. Other sensors, such as
  lidar, thermal, radar, or vibration, need converting to images or text first.

---

# Product proposal

I've built a first prototype of **Klaus Spaces**, bringing zero-shot
intelligence to the physical world. Klaus Spaces give Klaus the ability to
understand and act proactively with what's happening in the real world.

## The problem

Physical-world intelligence has so far been specialized to individual use
cases. Autonomous driving, robotics and industrial robots understand the
physical world well, but each one needs its own models, datasets and
engineering team.

Digital intelligence used to work the same way. Before LLMs, many problems were
tractable with traditional machine learning, but each needed a specialized
model, dataset and team. LLMs made zero-shot intelligence widely available, and
applications that hadn't been worth building became practical.

We want to bring [zero-shot physical intelligence](#model-capability) to
everyone, not only to those with their own datasets and engineering teams,
starting with individuals and small practitioners at home and in small
businesses.

## The product

![Devices and owner instructions feed into a Klaus Space, which holds an understanding of the place and persistent memory. It produces findings and actions, and findings go to Klaus, which talks back to the Space.](public/proposal/klaus-space-diagram.png)

A Klaus Space is a digital companion to a physical space, such as a workshop, a
home or a studio. It's made up of:

- **Devices:** the cameras, sensors and connected machines in the place. Each
  device describes its readings and the actions it supports.
- **Instructions:** the owner's standing guidance in plain language: how the
  place runs, its rules, and what to watch for.
- **Findings:** what Klaus has noticed, each tied to the device that saw it and
  the time it happened.
- **Actions:** what Klaus can tell the devices to do.

### Example: Home woodshop

- **Devices:** a shop camera, a bench camera, an air quality monitor, a bench
  arm, a dehumidifier and a smart breaker panel that can cut power to the
  machines.
- **Instructions:** "I'm building a walnut side table from this plan."

1. **Asking from anywhere.** Away from the shop, the owner asks from their
   phone, "Do I have enough walnut for a second table?" Klaus has the bench arm
   move a camera along the lumber rack, counts the boards and answers.
2. **Humidity.** Klaus tracks the shop's air humidity against the range the
   plan gives for the walnut. When the air is consistently out of range, Klaus
   warns the woodworker to check the moisture content of the boards before
   cutting.
3. **Following the plan.** Klaus follows the build and notices when the owner
   skips a step, such as gluing the aprons before dry-fitting the legs, and
   tells them before the glue sets.
4. **Safety.** Without being told to, Klaus watches for danger. If it sees
   smoke, fire or someone hurt, it cuts power to the machines at the breaker
   panel.

## Who it's for

The product aim is to bring the physical intelligence API into Klaus and get
millions of people using physical intelligence.

Our ICP is empowered humans: a solo person who owns a physical space and is
free to change it. We start with consumers in their homes and with small
businesses:

- **Homes:** homeowners and people with private spaces they control, where
  ownership and consent are clear.
- **Small businesses:** owner-operated workshops, cafés, studios, small retail
  and clinics. One person wears every hat, and the space is the business.

![The Klaus Spaces list, showing a Woodshop space and an Apartment space with their instructions and devices online.](public/proposal/spaces-list.png)

![The Woodshop space. Its instructions say to cut power if anything dangerous happens, and a finding reports that the table saw tipped over and Klaus cut power at the machine circuit breaker.](public/proposal/woodshop-space.png)

![A chat asking what's going on in the shop. Klaus reports the tipped-saw finding, compares it with a live frame showing the saw upright and the breaker reading power on, and advises checking the shop in person.](public/proposal/shop-chat.png)

## Why this fits Anthropic

**Anthropic sells general intelligence, not point solutions.** Spaces is a
general harness, not a vertical computer-vision product, so each new job it
takes on means more model usage, not more product to build. It connects to any
device through a common protocol, the way MCP did for software tools, so
Anthropic isn't the bottleneck for each hardware maker.

**Induce demand.** I don't expect Spaces to drive a large number of
subscriptions directly. There's an enormous product overhang even with today's
text and image intelligence. Spaces gives hundreds of millions of people their
first use of physical intelligence, which raises what they and the industry
expect, and brings large businesses, where most of the revenue is, to the core
model through the API.

**Anthropic should set the safety bar.** Understanding physical spaces at scale
and agents acting broadly in the world are exceptionally dangerous. Both are
also inevitable. For Anthropic's mission, it's critical that it leads the way
and sets a high bar for the controls people come to expect.

## F.A.Q.

### Why build this within Claude?

Anthropic is a platform company that ultimately sells intelligence. Products
like Claude Code started in a specialized domain. Increasingly, Claude Code is
less about coding and more a great general-purpose intelligence harness.

We should lean into that further by making Claude and Claude Code more
powerful, not by adding new product surfaces. See Claude Design → Artifacts.

Anthropic reached $30B+ in revenue with a few thousand employees by shipping
general solutions, not by selling B2B SaaS. That trend will continue because
general intelligence is broadly applicable. Claude is already that general
intelligence, so physical spaces belong inside the existing Claude ecosystem,
not in a separate product.

### What about safety?

- **Surveillance of others.** Employees, guests and neighbors didn't opt in.
  Owners attest that they control the space, recording is visibly indicated,
  and there's no face recognition or tracking of individuals.
- **Automating harm.** Physical actions can hurt people. Klaus takes only the
  actions the owner's instructions call for, from those each device offers,
  everything else needs approval, and devices keep their own safety interlocks.
- **Unexpected events.** Klaus will see things nobody asked about, such as
  someone collapsing or a crime in progress. We need a policy before launch on
  what it reports and to whom.
- **Contested uses.** Some uses are legal but sensitive, such as dynamic
  pricing from foot traffic or scoring employee productivity. The usage policy
  should rule on these up front.
- **Over-reliance.** With two nines of uptime, Klaus must never be anyone's
  only smoke detector.
