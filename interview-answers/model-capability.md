> **DRAFT**

# Model Capability

By late 2027, commercially available models will provide zero-shot intelligence over physical environments. These models will continuously observe, understand, and reason about the physical world without environment- or task-specific training.

Their core capabilities:

- **Continuous perception:** Consume a continuous video stream rather than discrete still images, and respond in near real time. Instead of uploading a clip and asking a question, developers give the model a task, stream video in, and get a stream of outputs back.
- **Persistent world state:** Keep an evolving picture of the environment over time, including past events and objects temporarily out of view.
- **Physical understanding:** Grasp physical relationships and the immediate consequences of actions.
- **Anticipation:** Spot emerging problems from trends and patterns before they materialize.
## Why now?

Physical intelligence sits at the confluence of important forces

- **Widely accepted importance:** Automated American factories are attracting record capital. [Hadrian raised $1.37B](https://www.axios.com/2026/08/06/hadrian-series-d-defense-production) to build automated factories for defense and aerospace parts, and [Arda raised $230M](https://siliconangle.com/?p=851285) to automate US manufacturing lines. Robotics and physical-AI venture funding reached [~$48B by October 2026](https://pitchbook.com/news/reports/q2-2026-robotics-physical-ai-report-the-money-is-in-the-motion), up from $27.6B in all of 2025.
- **Commercial lab signals:** Within one quarter of 2026, labs shipped separate layers of the stack: [Gemini Robotics-ER 2](https://blog.google/innovation-and-ai/models-and-research/google-deepmind/gemini-robotics-er-2/) reasons over streaming video and calls tools, NVIDIA's [Cosmos Reason 2 video blueprint](https://github.com/NVIDIA-AI-Blueprints/video-search-and-summarization) pairs live-camera reasoning with persistent memory, and Anthropic's [Model Hardware Standard](https://www.anthropic.com/news/model-hardware-standard-research-preview) lets agents operate physical devices.
- **Research feasibility:** [OneStreamer](https://arxiv.org/abs/2610.01762) unifies streaming perception, memory, and proactive response in a single open 4B model. [V-JEPA 2.1](https://arxiv.org/abs/2603.14482) advances action anticipation, and the gap between frontier models and humans on [spatial reasoning](https://arxiv.org/abs/2412.14171) has halved since 2024.

## Why is this transformative?

Before LLMs, many problems were tractable with traditional machine learning, but solving them required specialized models, datasets, and engineering teams. LLMs made zero-shot intelligence widely available across digital domains, unlocking applications previously considered intractable.

Physical intelligence remains largely in the pre-LLM paradigm. Autonomous driving, robotics, and industrial vision systems demonstrate sophisticated physical understanding, but require substantial domain-specific investment.

General-purpose physical intelligence will similarly democratize spatial awareness and foresight. Rather than engineering bespoke systems, developers will be able to connect existing cameras and sensors, describe objectives in natural language, and deploy intelligence into previously unseen physical environments.

Making intelligence ambiently available in the physical world will fundamentally expand the scope of work AI can perform, even without the ability to directly manipulate its surroundings.

## Limitations

- **Latency:** ~500 ms end-to-end, since inference is still cloud-hosted. Not suited to real-time applications through the API.
- **Uptime:** ~Two nines, similar to today's model APIs. Not suited to mission-critical applications.
- **Short spatial window:** Full spatial context will only fit in a sliding window of minutes, almost certainly under an hour. Anything older will depend on compression into text, losing spatial detail.
- **Short-horizon physical prediction:** Models will understand the immediate consequences of actions, but won't reliably simulate physical dynamics far ahead. Foresight comes from patterns over time, not physical simulation.
- **Single perspective:** Input will initially be one video stream at a time. The camera can move, and any lens works, from wide-angle to fisheye, but models won't reliably fuse several simultaneous viewpoints into one understanding of a space.
- **Safety:** Safety concerns will slow initial rollout. Continuous observation of physical spaces will need very strong guardrails before broad adoption.
