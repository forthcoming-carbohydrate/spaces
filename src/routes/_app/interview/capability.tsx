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
        without environment- or task-specific training.
      </p>
      <p>Their core capabilities:</p>
      <ul>
        <li>
          <strong>Continuous perception:</strong> Consume a continuous video
          stream rather than discrete still images, and respond in near real
          time. Instead of uploading a clip and asking a question, developers
          give the model a task, stream video in, and get a stream of outputs
          back.
        </li>
        <li>
          <strong>Persistent world state:</strong> Keep an evolving picture of
          the environment over time, including past events and objects
          temporarily out of view.
        </li>
        <li>
          <strong>Physical understanding:</strong> Grasp physical
          relationships and the immediate consequences of actions.
        </li>
        <li>
          <strong>Anticipation:</strong> Spot emerging problems from trends and
          patterns before they materialize.
        </li>
      </ul>

      <h2>Why now?</h2>
      <p>Physical intelligence sits at the confluence of important forces</p>
      <ul>
        <li>
          <strong>Widely accepted importance:</strong> Automated American
          factories are attracting record capital.{" "}
          <a href="https://www.axios.com/2026/08/06/hadrian-series-d-defense-production">
            Hadrian raised $1.37B
          </a>{" "}
          to build automated factories for defense and aerospace parts, and{" "}
          <a href="https://siliconangle.com/?p=851285">Arda raised $230M</a> to
          automate US manufacturing lines. Robotics and physical-AI venture
          funding reached{" "}
          <a href="https://pitchbook.com/news/reports/q2-2026-robotics-physical-ai-report-the-money-is-in-the-motion">
            ~$48B by October 2026
          </a>
          , up from $27.6B in all of 2025.
        </li>
        <li>
          <strong>Commercial lab signals:</strong> Within one quarter of 2026,
          labs shipped separate layers of the stack:{" "}
          <a href="https://blog.google/innovation-and-ai/models-and-research/google-deepmind/gemini-robotics-er-2/">
            Gemini Robotics-ER 2
          </a>{" "}
          reasons over streaming video and calls tools, NVIDIA&apos;s{" "}
          <a href="https://github.com/NVIDIA-AI-Blueprints/video-search-and-summarization">
            Cosmos Reason 2 video blueprint
          </a>{" "}
          pairs live-camera reasoning with persistent memory, and
          Anthropic&apos;s{" "}
          <a href="https://www.anthropic.com/news/model-hardware-standard-research-preview">
            Model Hardware Standard
          </a>{" "}
          lets agents operate physical devices.
        </li>
        <li>
          <strong>Research feasibility:</strong>{" "}
          <a href="https://arxiv.org/abs/2610.01762">OneStreamer</a> unifies
          streaming perception, memory, and proactive response in a single
          open 4B model.{" "}
          <a href="https://arxiv.org/abs/2603.14482">V-JEPA 2.1</a> advances
          action anticipation, and the gap between frontier models and humans on{" "}
          <a href="https://arxiv.org/abs/2412.14171">spatial reasoning</a> has
          halved since 2024.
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
        fundamentally expand the scope of work AI can perform, even without the
        ability to directly manipulate its surroundings.
      </p>

      <h2>Limitations</h2>
      <ul>
        <li>
          <strong>Latency:</strong> ~500 ms end-to-end, since inference is
          still cloud-hosted. Not suited to real-time applications through the
          API.
        </li>
        <li>
          <strong>Uptime:</strong> ~Two nines, similar to today&apos;s model
          APIs. Not suited to mission-critical applications.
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
          <strong>Single perspective:</strong> Input will initially be one
          video stream at a time. The camera can move, and any lens works, from
          wide-angle to fisheye, but models won&apos;t reliably fuse several
          simultaneous viewpoints into one understanding of a space.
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
