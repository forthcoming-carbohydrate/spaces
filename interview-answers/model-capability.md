> **DRAFT**

# Model Capability

By late 2027, commercially available models will provide zero-shot intelligence over physical environments. These models will continuously observe, understand, and reason about the physical world without environment- or task-specific training.

These models will

- **Continuous perception:** Understand objects, activities, spatial relationships, and changes in an environment in near real time.
- **Persistent world state:** Maintain an evolving understanding of the environment, including historical events and temporarily unobservable objects.
- **Physical understanding:** Understand physical relationships and the immediate consequences of actions.
- **Anticipation:** Recognize trends and patterns over time, identifying emerging problems before they materialize.
- **Proactive agency:** Independently determine when to reason, communicate, invoke tools, or request human intervention.

## Why now?

Physical intelligence sits at the confluence of important forces

- **Widely accepted importance:** Robotics and physical-AI venture funding reached [~$48B by October 2026](https://pitchbook.com/news/reports/q2-2026-robotics-physical-ai-report-the-money-is-in-the-motion), up from $27.6B in all of 2025, including [$1B+ bets on general world models](https://www.technologyreview.com/2026/01/22/1131661/yann-lecuns-new-venture-ami-labs/amp/). The US and China both treat embodied AI as a strategic priority.
- **Commercial lab signals:** Within one quarter of 2026, labs shipped separate layers of the stack: [Gemini Robotics-ER 2](https://blog.google/innovation-and-ai/models-and-research/google-deepmind/gemini-robotics-er-2/) reasons over streaming video and calls tools, NVIDIA's [Cosmos Reason 2 video blueprint](https://github.com/NVIDIA-AI-Blueprints/video-search-and-summarization) pairs live-camera reasoning with persistent memory, and Anthropic's [Model Hardware Standard](https://www.anthropic.com/news/model-hardware-standard-research-preview) lets agents operate physical devices.
- **Research feasibility:** [OneStreamer](https://arxiv.org/abs/2610.01762) unifies streaming perception, memory, and proactive response in a single open 4B model. [V-JEPA 2.1](https://arxiv.org/abs/2603.14482) advances action anticipation, and the gap between frontier models and humans on [spatial reasoning](https://arxiv.org/abs/2412.14171) has halved since 2024.

## Why is this transformative?

Before LLMs, many problems were tractable with traditional machine learning, but solving them required specialized models, datasets, and engineering teams. LLMs made zero-shot intelligence widely available across digital domains, unlocking applications previously considered intractable.

Physical intelligence remains largely in the pre-LLM paradigm. Autonomous driving, robotics, and industrial vision systems demonstrate sophisticated physical understanding, but require substantial domain-specific investment.

General-purpose physical intelligence will similarly democratize spatial awareness and foresight. Rather than engineering bespoke systems, developers will be able to connect existing cameras and sensors, describe objectives in natural language, and deploy intelligence into previously unseen physical environments.

Making intelligence ambiently available in the physical world will fundamentally expand the scope of work AI can perform, even without the ability to directly manipulate its surroundings.

## Limitations

- **Short-horizon physical prediction:** Models describe what is happening far better than they simulate what happens next. They score near chance on [intuitive physics](https://arxiv.org/abs/2506.09849), and useful prediction horizons can be under a second. Foresight comes from patterns over time, not physical simulation.
- **Object permanence:** Tracking objects through occlusion remains unreliable.
- **Proactive timing:** Deciding when to speak up is the least mature capability.
- **Throughput:** Commercial streaming runs at ~1 frame per second, so fast events can be missed. Cloud-hosted inference is not suited to mission-critical or real-time control.

## Safety

- Discrete? I hope not!
- Single-perspective:
