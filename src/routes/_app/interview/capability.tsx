import { createFileRoute } from "@tanstack/react-router";
import { InterviewPage } from "@/components/interview-page";

export const Route = createFileRoute("/_app/interview/capability")({
  component: CapabilityPage,
});

function CapabilityPage() {
  return (
    <InterviewPage>
      <h1>Model Capability</h1>
      <p>
        By late 2027, commercially available models will provide zero-shot
        intelligence over physical environments. These models will
        continuously observe, understand, and reason about the physical world
        without environment- or task-specific fine-tuning.
      </p>
      <p>Their core capabilities:</p>
      <ul>
        <li>
          <strong>Continuous perception:</strong> Consume a live video stream
          and provide outputs in near real time.
        </li>
        <li>
          <strong>Persistent world state:</strong> Keep an evolving picture of
          the environment, including recent events and objects briefly out of
          view.
        </li>
        <li>
          <strong>Physical understanding:</strong> Grasp common physical
          relationships and the immediate consequences of actions.
        </li>
      </ul>

      <h2>Why now?</h2>
      <p>
        Physical intelligence is a widely understood limitation of current AI
        models, and an area of heavy investment from research, venture funding,
        and national priority standpoints.
      </p>
      <p>
        <strong>Research feasibility:</strong> Streaming video understanding has
        become an active field, with work from more than 15 labs in 2026. Key
        results:
      </p>
      <ul>
        <li>
          <strong>Commercial continuous perception:</strong>{" "}
          <a href="https://ai.google.dev/gemini-api/docs/models/gemini-robotics-er-2-streaming-preview">
            Gemini Robotics-ER 2 Streaming
          </a>{" "}
          (Google, July 2026 preview) is a commercial API model that takes a
          live camera stream for the length of a robot task and revises its
          plan as it watches.
        </li>
        <li>
          <strong>Continuous perception at viable cost:</strong>{" "}
          <a href="https://arxiv.org/abs/2510.18269">StreamingTOM</a> (CVPR
          2026) showed the memory cost of watching video can be held fixed
          instead of growing with every frame, so a model can watch all day.
        </li>
        <li>
          <strong>Persistent world state:</strong> Researchers are now building
          shared evaluations for memory in streaming video, which happens once
          enough groups are working on the same problem. Four were released
          between September and November 2026:{" "}
          <a href="https://arxiv.org/abs/2609.37559">APM-Bench</a>,{" "}
          <a href="https://arxiv.org/abs/2610.19063">WorldMemBench</a>,{" "}
          <a href="https://arxiv.org/abs/2611.25865">ProSpace</a>, and{" "}
          <a href="https://arxiv.org/abs/2611.15640">MemInStream</a>. They test
          whether models recall objects after they leave view, keep events
          consistent over time, and carry memory across sessions.
        </li>
        <li>
          <strong>All three in one model:</strong>{" "}
          <a href="https://arxiv.org/abs/2610.01762">OneStreamer</a> (NJU and
          Shanghai AI Lab, 2026) showed streaming perception, time-stamped
          memory of past events, and deciding when to speak can be trained into
          a single model, leading open models on eight streaming benchmarks.
        </li>
        <li>
          <strong>Physical understanding:</strong>{" "}
          <a href="https://arxiv.org/abs/2506.09985">V-JEPA 2</a> (Meta, 2025)
          learned physical dynamics from video well enough to plan robot
          actions zero-shot in labs it had never seen, with under 62 hours of
          robot data, though only over short horizons.
        </li>
      </ul>

      <h2>Why is this transformative?</h2>
      <p>
        Before LLMs, many problems were tractable with traditional machine
        learning, but solving them required specialized models, datasets, and
        engineering teams. LLMs made zero-shot intelligence widely available
        across digital domains, unlocking applications previously considered
        intractable.
      </p>
      <p>
        Physical intelligence remains largely in the pre-LLM paradigm.
        Autonomous driving, robotics, and industrial vision systems demonstrate
        sophisticated physical understanding, but require substantial
        domain-specific investment.
      </p>
      <p>
        General-purpose physical intelligence will similarly democratize
        spatial awareness and foresight. Rather than engineering bespoke
        systems, developers will be able to connect existing cameras and
        sensors, describe objectives in natural language, and deploy
        intelligence into previously unseen physical environments.
      </p>
      <p>
        Making intelligence ambiently available in the physical world will
        fundamentally expand the scope of work AI can perform.
      </p>

      <h2>Limitations</h2>
      <ul>
        <li>
          <strong>Quality of service:</strong> Roughly 500 ms end-to-end, since
          inference is cloud-hosted, and about two nines of reliability. Not
          suited to latency-sensitive or mission-critical applications.
        </li>
        <li>
          <strong>Short spatial window:</strong> Full spatial context will
          only fit in a sliding window of minutes, almost certainly under an
          hour. Anything older will depend on compression into text, losing
          spatial detail.
        </li>
        <li>
          <strong>Short-horizon physical prediction:</strong> Models will
          understand the immediate consequences of actions, but won&apos;t
          reliably simulate physical dynamics far ahead. Foresight comes from
          patterns over time, not physical simulation.
        </li>
        <li>
          <strong>Limited perspective:</strong> Input will initially be one or
          a few video streams at a time. The camera can move, and any lens
          works, from wide-angle to fisheye, but models won&apos;t reliably
          fuse many simultaneous viewpoints into one understanding of a space.
        </li>
        <li>
          <strong>Vision-based:</strong> Models will take camera video, plus
          audio and text. Data from other sensors, such as lidar, thermal,
          radar, or vibration, will need converting to images or text first.
        </li>
        <li>
          <strong>Safety:</strong> Safety concerns will slow initial rollout.
          Continuous observation of physical spaces will need very strong
          guardrails before broad adoption.
        </li>
      </ul>
    </InterviewPage>
  );
}
