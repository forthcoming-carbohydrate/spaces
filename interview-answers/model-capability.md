> **DRAFT**

# Model Capability

By late 2027, commercially available models will provide zero-shot intelligence over physical environments. These models will continuously observe, understand, and reason about the physical world without environment- or task-specific fine-tuning.

Their core capabilities:

- **Continuous perception:** Consume a live video stream, not uploaded clips or single images, and respond in near real time. Developers give the model a task, stream video in, and get a stream of outputs back.
- **Persistent world state:** Keep an evolving picture of the environment, including recent events and objects briefly out of view.
- **Physical understanding:** Grasp common physical relationships and the immediate consequences of actions.
## Why now?

Physical intelligence sits at the confluence of important forces

- **National priority:** The [AI Action Plan](https://www.whitehouse.gov/wp-content/uploads/2025/07/Americas-AI-Action-Plan.pdf) states that AI "will enable a wide range of new innovations in the physical world." The [October 2026 robotics proclamation](https://www.whitehouse.gov/fact-sheets/2026/10/fact-sheet-president-donald-j-trump-adjusts-imports-of-robotics-industrial-machinery-and-their-parts-and-components-into-the-united-states/) describes robotics and industrial machinery as "indispensable to virtually all modern manufacturing."
- **Research feasibility:** Streaming video understanding has become an active field, with work from more than 15 labs in 2026. Key results:
  - [Gemini 3.8 Live](https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/guides/gemini-3-8-live) (Google, 2026) is generally available and takes a live camera feed at one frame per second, responding with sub-second latency.
  - [StreamingTOM](https://arxiv.org/abs/2510.18269) (CVPR 2026) cut the memory cache for streaming video 15.7x and halved time to first response, making always-on video cheaper.
  - [Cambrian-S](https://arxiv.org/abs/2511.04670) (NYU, 2025) showed that training on spatial data adds about 30 points on the VSI-Bench spatial reasoning benchmark, and that a memory driven by prediction error outperforms proprietary models on long-video spatial recall.
  - [OneStreamer](https://arxiv.org/abs/2610.01762) (NJU and Shanghai AI Lab, 2026) combines streaming perception, time-stamped memory, and deciding when to respond in one open 4B model, leading eight streaming benchmarks among open models.
  - [V-JEPA 2](https://arxiv.org/abs/2506.09985) (Meta, 2025), trained on over 1M hours of video, planned robot actions zero-shot in two unseen labs after under 62 hours of robot data, though its planning horizon is short.

## Why is this transformative?

Before LLMs, many problems were tractable with traditional machine learning, but solving them required specialized models, datasets, and engineering teams. LLMs made zero-shot intelligence widely available across digital domains, unlocking applications previously considered intractable.

Physical intelligence remains largely in the pre-LLM paradigm. Autonomous driving, robotics, and industrial vision systems demonstrate sophisticated physical understanding, but require substantial domain-specific investment.

General-purpose physical intelligence will similarly democratize spatial awareness and foresight. Rather than engineering bespoke systems, developers will be able to connect existing cameras and sensors, describe objectives in natural language, and deploy intelligence into previously unseen physical environments.

Making intelligence ambiently available in the physical world will fundamentally expand the scope of work AI can perform, even without the ability to directly manipulate its surroundings.

## Limitations

- **Quality of service:** Roughly 500 ms end-to-end, since inference is cloud-hosted, and about two nines of reliability. Not suited to latency-sensitive or mission-critical applications.
- **Short spatial window:** Full spatial context will only fit in a sliding window of minutes, almost certainly under an hour. Anything older will depend on compression into text, losing spatial detail.
- **Short-horizon physical prediction:** Models will understand the immediate consequences of actions, but won't reliably simulate physical dynamics far ahead. Foresight comes from patterns over time, not physical simulation.
- **Limited perspective:** Input will initially be one or a few video streams at a time. The camera can move, and any lens works, from wide-angle to fisheye, but models won't reliably fuse many simultaneous viewpoints into one understanding of a space.
- **Vision-based:** Models will take camera video, plus audio and text. Data from other sensors, such as lidar, thermal, radar, or vibration, will need converting to images or text first.
- **Safety:** Safety concerns will slow initial rollout. Continuous observation of physical spaces will need very strong guardrails before broad adoption.
