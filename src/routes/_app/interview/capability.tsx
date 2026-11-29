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
          <strong>Continuous perception:</strong> Consume a live video stream,
          not uploaded clips or single images, and respond in near real time.
          Developers give the model a task, stream video in, and get a stream
          of outputs back.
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
        <li>
          <strong>Anticipation:</strong> Flag emerging problems from trends and
          patterns before they materialize, for a person to review.
        </li>
      </ul>

      <h2>Why now?</h2>
      <p>Physical intelligence sits at the confluence of three forces</p>
      <ul>
        <li>
          <strong>Economic share:</strong> Physical industries, including
          manufacturing, construction, healthcare, energy, and logistics,
          account for about 37% of US GDP. Physical tasks make up{" "}
          <a href="https://www.anthropic.com/research/what-work-can-robots-do">
            46% of US working time
          </a>
          . AI adoption is{" "}
          <a href="https://www2.census.gov/library/working-papers/2026/adrm/ces/CES-WP-26-25.pdf">
            lowest in these sectors
          </a>
          .
        </li>
        <li>
          <strong>National priority:</strong> The{" "}
          <a href="https://www.whitehouse.gov/wp-content/uploads/2025/07/Americas-AI-Action-Plan.pdf">
            AI Action Plan
          </a>{" "}
          states that AI &ldquo;will enable a wide range of new innovations in
          the physical world.&rdquo; The{" "}
          <a href="https://www.whitehouse.gov/fact-sheets/2026/10/fact-sheet-president-donald-j-trump-adjusts-imports-of-robotics-industrial-machinery-and-their-parts-and-components-into-the-united-states/">
            October 2026 robotics proclamation
          </a>{" "}
          describes robotics and industrial machinery as &ldquo;indispensable
          to virtually all modern manufacturing.&rdquo;
        </li>
        <li>
          <strong>Research and products:</strong> Streaming video
          understanding went from a few papers in 2024 to work from more than
          15 labs in 2026, including{" "}
          <a href="https://arxiv.org/abs/2610.01762">OneStreamer</a>, and
          production APIs already accept live camera input. In physical
          automation, manipulation is the main constraint; perception and
          reasoning limit only{" "}
          <a href="https://www.anthropic.com/research/what-work-can-robots-do">
            ~8% of physical tasks
          </a>
          .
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
