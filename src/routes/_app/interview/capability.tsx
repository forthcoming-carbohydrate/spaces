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
      <p>These models will</p>
      <ul>
        <li>
          <strong>Continuous perception:</strong> Understand objects,
          activities, spatial relationships, and changes in an environment in
          near real time.
        </li>
        <li>
          <strong>Persistent world state:</strong> Maintain an evolving
          understanding of the environment, including historical events and
          temporarily unobservable objects.
        </li>
        <li>
          <strong>Physical understanding:</strong> Understand physical
          relationships and the immediate consequences of actions.
        </li>
        <li>
          <strong>Anticipation:</strong> Recognize trends and patterns over
          time, identifying emerging problems before they materialize.
        </li>
        <li>
          <strong>Proactive agency:</strong> Independently determine when to
          reason, communicate, invoke tools, or request human intervention.
        </li>
      </ul>

      <h2>Why now?</h2>
      <p>Physical intelligence sits at the confluence of important forces</p>
      <ul>
        <li>
          <strong>Widely accepted importance:</strong> Robotics and
          physical-AI venture funding reached{" "}
          <a href="https://pitchbook.com/news/reports/q2-2026-robotics-physical-ai-report-the-money-is-in-the-motion">
            ~$48B by October 2026
          </a>
          , up from $27.6B in all of 2025, including{" "}
          <a href="https://www.technologyreview.com/2026/01/22/1131661/yann-lecuns-new-venture-ami-labs/amp/">
            $1B+ bets on general world models
          </a>
          . The US and China both treat embodied AI as a strategic priority.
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
          <strong>Short-horizon physical prediction:</strong> Models describe
          what is happening far better than they simulate what happens next.
          They score near chance on{" "}
          <a href="https://arxiv.org/abs/2506.09849">intuitive physics</a>, and
          useful prediction horizons can be under a second. Foresight comes
          from patterns over time, not physical simulation.
        </li>
        <li>
          <strong>Object permanence:</strong> Tracking objects through
          occlusion remains unreliable.
        </li>
        <li>
          <strong>Proactive timing:</strong> Deciding when to speak up is the
          least mature capability.
        </li>
        <li>
          <strong>Throughput:</strong> Commercial streaming runs at ~1 frame
          per second, so fast events can be missed. Cloud-hosted inference is
          not suited to mission-critical or real-time control.
        </li>
      </ul>

      <h2>Safety</h2>
      <ul>
        <li>Discrete? I hope not!</li>
        <li>Single-perspective:</li>
      </ul>
    </InterviewPage>
  );
}
