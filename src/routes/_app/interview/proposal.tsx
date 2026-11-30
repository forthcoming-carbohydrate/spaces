import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Example,
  ExampleCard,
  InterviewPage,
} from "@/components/interview-page";

export const Route = createFileRoute("/_app/interview/proposal")({
  component: ProposalPage,
});

function ProposalPage() {
  return (
    <InterviewPage>
      <h1>Product proposal</h1>
      <p>
        I’ve built a first prototype of <strong>Klaus Spaces</strong>, bringing
        zero-shot intelligence to the physical world. Klaus Spaces give Klaus
        the ability to understand and act proactively with what’s happening in
        the real world.
      </p>

      <h2>The problem</h2>
      <p>
        Physical-world intelligence has so far been specialized to individual
        use cases. Autonomous driving, robotics and industrial robots understand
        the physical world well, but each one needs its own models, datasets and
        engineering team.
      </p>
      <p>
        Digital intelligence used to work the same way. Before LLMs, many
        problems were tractable with traditional machine learning, but each
        needed a specialized model, dataset and team. LLMs made zero-shot
        intelligence widely available, and applications that hadn’t been worth
        building became practical.
      </p>
      <p>
        We want to bring{" "}
        <Link to="/interview/capability">zero-shot physical intelligence</Link>{" "}
        to everyone, not only to those with their own datasets and engineering
        teams, starting with individuals and small practitioners at home and in
        small businesses.
      </p>

      <h2>The product</h2>
      <img
        src="/proposal/klaus-space-diagram.png"
        alt="Devices and owner instructions feed into a Klaus Space, which holds an understanding of the place and persistent memory. It produces findings and actions, and findings go to Klaus, which talks back to the Space."
        className="mb-5 w-full rounded-lg"
      />
      <p>
        A Klaus Space is a digital companion to a physical space, such as a
        workshop, a home or a studio. It’s made up of:
      </p>
      <ul>
        <li>
          <strong>Devices:</strong> the cameras, sensors and connected machines
          in the place. Each device describes its readings and the actions it
          supports.
        </li>
        <li>
          <strong>Instructions:</strong> the owner’s standing guidance in plain
          language: how the place runs, its rules, and what to watch for.
        </li>
        <li>
          <strong>Findings:</strong> what Klaus has noticed, each tied to the
          device that saw it and the time it happened.
        </li>
        <li>
          <strong>Actions:</strong> what Klaus can tell the devices to do.
        </li>
      </ul>
      <ExampleCard title="Example: Home woodshop">
        <ul>
          <li>
            <strong>Devices:</strong> a shop camera, a bench camera, an air
            quality monitor, a bench arm, a dehumidifier and a smart breaker
            panel that can cut power to the machines.
          </li>
          <li>
            <strong>Instructions:</strong> “I’m building a walnut side table
            from this plan.”
          </li>
        </ul>
        <Example number={1} title="Asking from anywhere">
          <p>
            Away from the shop, the owner asks from their phone, “Do I have
            enough walnut for a second table?” Klaus has the bench arm move a
            camera along the lumber rack, counts the boards and answers.
          </p>
        </Example>
        <Example number={2} title="Humidity">
          <p>
            Klaus checks the shop’s humidity against what the plan says the
            walnut needs. When it drifts out of range, Klaus turns on the
            dehumidifier.
          </p>
        </Example>
        <Example number={3} title="Following the plan">
          <p>
            Klaus follows the build and notices when the owner skips a step,
            such as gluing the aprons before dry-fitting the legs, and tells
            them before the glue sets.
          </p>
        </Example>
        <Example number={4} title="Safety">
          <p>
            Without being told to, Klaus watches for danger. If it sees smoke,
            fire or someone hurt, it cuts power to the machines at the breaker
            panel.
          </p>
        </Example>
      </ExampleCard>

      <h2>Who it’s for</h2>
      <p>
        We want to pair Klaus with an invested and empowered human, someone who
        owns the outcome of a physical space and is free to change how it’s run.
        That’s why we start with:
      </p>
      <ul>
        <li>
          <strong>Homes:</strong> homeowners and people with private spaces they
          control, where ownership and consent are clear.
        </li>
        <li>
          <strong>Small businesses:</strong> owner-operated workshops, cafés,
          studios, small retail and clinics. One person wears every hat, and the
          space is the business.
        </li>
      </ul>
      <p>
        These users already own cameras, sensors and other devices, make their
        own purchasing decisions, and have no option for general physical
        intelligence. They’re the Spaces equivalent of the software engineer who
        adopted Claude Code: one person who can reshape their own work around an
        agent.
      </p>

      <h2>Why this fits Anthropic</h2>
      <p>Guiding principles:</p>
      <ul>
        <li>
          <strong>Sell intelligence, not point solutions.</strong> Spaces is a
          general harness, not a vertical computer-vision product. Each new job
          it takes on means more model usage, not more product to build.
        </li>
        <li>
          <strong>Standards, not hardware partnerships.</strong> Anthropic
          shouldn’t be in the business of working with lots of hardware
          manufacturers. It builds the standards and the general intelligence
          that can connect to any device, so it isn’t the bottleneck for each
          one.
        </li>
        <li>
          <strong>Pair with an empowered human.</strong> Like Claude Code with
          software engineers, Spaces serves a person with a flexible role, not a
          single job function or task.
        </li>
        <li>
          <strong>Not a profit center on its own.</strong> The goal isn’t plan
          upgrades. It’s to raise the level of spatial intelligence everyone
          expects. We start with the people we can reach directly, individuals
          and small businesses. Millions of people using general spatial
          intelligence will raise what the industry imagines and expects, and
          that brings large businesses, where most of the revenue is, to the
          core model through the API.
        </li>
      </ul>
      <p>
        There’s an enormous product overhang even with today’s text and image
        intelligence. Spaces exists to create demand for physical intelligence
        as the capability arrives, and to pull OEMs, other labs and developers
        toward a common way of exposing devices to models, the way MCP did for
        software tools. (“Standard” is used loosely here. Part of the point of
        general intelligence is that it can work without one.)
      </p>
      <p>
        A model watching a home or business is far more intimate than a chatbot,
        and the first products in this space will set what people expect.
        Anthropic should set the safety bar from the start, because the
        companies that move first may not.
      </p>

      <h2>What it does</h2>
      <p>
        Examples from the prototype’s two spaces, a woodshop and an apartment:
      </p>
      <ul>
        <li>
          <strong>Investigate.</strong> “Why did air quality spike this
          afternoon?” Klaus checks the shop camera’s history, sees the table saw
          ran with the dust collector off, and answers with the frames to prove
          it.
        </li>
        <li>
          <strong>Anticipate.</strong> Klaus notices a walnut offcut left on the
          saw table before the next cut, or crumbs building up around the
          kitchen counter, and raises it before it becomes a problem.
        </li>
        <li>
          <strong>Act.</strong> Klaus sends the robot vacuum to the kitchen, or
          has the bench arm clear the offcut, using actions the devices describe
          themselves.
        </li>
        <li>
          <strong>Do the digital work.</strong> Klaus reorders sandpaper when
          the bin looks empty, logs hours against a commission, or drafts an
          insurance claim with photos of the leak.
        </li>
      </ul>
      <p>
        One agent and one conversation cover all four. That’s the difference
        between Spaces and a smarter camera.
      </p>

      <h2>A compelling v1</h2>
      <p>v1 supports a narrow set of hardware and a wide range of jobs.</p>
      <ol>
        <li>
          <strong>Connect what you already have.</strong> A small gateway (an
          app on a hub, a mini PC or a spare phone) finds cameras and devices on
          the local network and connects them to a Space over a single protocol.
          Each device announces itself along with its actions and their
          parameters, so Klaus can call them as tools without any
          device-specific integration. The prototype’s device protocol is that
          contract.
        </li>
        <li>
          <strong>A persistent space.</strong> Each Space keeps a working model
          of the place: areas, devices, notable objects, a timeline of events
          with frames, and the owner’s standing notes (“the saw is never left
          running”). Conversations start from this state instead of from
          scratch.
        </li>
        <li>
          <strong>Ask, and be told.</strong> A chat for questions and
          delegation, plus proactive messages when Klaus decides something needs
          attention, scoped by the owner’s standing instructions.
        </li>
        <li>
          <strong>Tools beyond the room.</strong> Standard MCP connectors, so
          things Klaus observes turn into digital work.
        </li>
        <li>
          <strong>Guardrails by default.</strong> Spaces is read-only until the
          owner turns on actions device by device. Actions that move things or
          spend money need approval until the owner grants more autonomy, and
          every action goes into an audit log with frames attached.
        </li>
      </ol>
      <p>
        <strong>Not in v1:</strong> our own hardware, safety-critical monitoring
        (fire, medical, security response), multi-site enterprise deployments,
        and on-device inference.
      </p>
      <p>
        <strong>How we’ll know it’s working:</strong> weekly active spaces, the
        share of Klaus-initiated messages that owners act on rather than
        dismiss, and the number of distinct jobs per space. Breadth of jobs is
        the thesis, so it’s the metric that matters most.
      </p>

      <h2>Engineering tradeoffs</h2>
      <ul>
        <li>
          <strong>Continuous video is expensive.</strong> Streaming every frame
          from every camera into a frontier model isn’t viable. The gateway runs
          cheap change detection and sends sampled frames and events, and the
          model decides when it needs a closer look (a fresh snapshot, a higher
          frame rate, another angle). The model’s proactive agency doubles as
          our main cost lever.
        </li>
        <li>
          <strong>Latency and uptime.</strong> About 500 ms and roughly two
          nines are fine for noticing and assisting, but not for closing a
          control loop. Devices keep their own low-level control: the vacuum
          navigates itself, so Klaus says “clean the kitchen,” not “turn left.”
        </li>
        <li>
          <strong>Memory.</strong> Raw footage won’t fit in context. Space state
          is a structured summary with pointers back to frames, compacted over
          time the same way Claude Code compacts long sessions.
        </li>
        <li>
          <strong>Privacy as architecture.</strong> Frames stay on the gateway
          unless the model asks for them, owners control retention, and nothing
          leaves the space just to be stored.
        </li>
      </ul>

      <h2>Taken to its full potential</h2>
      <ul>
        <li>
          <strong>An open device protocol.</strong> Any OEM or hobbyist can make
          a device Klaus-ready, just as any developer can write an MCP server
          today.
        </li>
        <li>
          <strong>From one space to many.</strong> The same harness can serve a
          franchise owner, a property manager or a school district once trust is
          established with single spaces.
        </li>
        <li>
          <strong>Robots are just another device.</strong> As manipulation
          improves, a Space that only watched can start to act, and the
          relationship and trust between owner and agent are already in place.
        </li>
        <li>
          <strong>Space as a platform.</strong> Developers build vertical apps
          (inventory, compliance, accessibility) on top of Space state instead
          of building their own perception.
        </li>
      </ul>

      <h2>Risks and safety</h2>
      <ul>
        <li>
          <strong>Surveillance of others.</strong> Employees, guests and
          neighbors are affected but didn’t opt in. In v1, owners attest that
          they control the space, recording is visibly indicated, there is no
          face recognition or tracking of individuals, and Klaus declines to
          operate in spaces the owner doesn’t control.
        </li>
        <li>
          <strong>Automating harm.</strong> Physical actions can hurt people.
          Approval gates and per-device action allowlists come first, and
          devices keep their own safety interlocks.
        </li>
        <li>
          <strong>Unexpected events.</strong> Klaus will see things nobody asked
          about, such as someone collapsing or a crime in progress. We need a
          clear policy before launch on what Klaus surfaces, to whom, and how it
          avoids implying it’s a monitoring service.
        </li>
        <li>
          <strong>Contested uses.</strong> Some uses are legal but sensitive,
          such as dynamic pricing from foot traffic or scoring employee
          productivity. We should draw these lines in the usage policy up front,
          not after the press cycle.
        </li>
        <li>
          <strong>Over-reliance.</strong> With two nines of uptime, Spaces must
          never be anyone’s only smoke detector.
        </li>
      </ul>

      <h2>F.A.Q.</h2>
      <h3>Why build this within Claude?</h3>
      <p>
        Anthropic is a platform company that ultimately sells intelligence.
        Products like Claude Code started in a specialized domain. Increasingly,
        Claude Code is less about coding and more a great general-purpose
        intelligence harness.
      </p>
      <p>
        We should lean into that further by making Claude and Claude Code more
        powerful, not by adding new product surfaces. See Claude Design →
        Artifacts.
      </p>
      <p>
        Anthropic reached $30B+ in revenue with a few thousand employees by
        shipping general solutions, not by selling B2B SaaS. That trend will
        continue because general intelligence is broadly applicable. Claude is
        already that general intelligence, so physical spaces belong inside the
        existing Claude ecosystem, not in a separate product.
      </p>
    </InterviewPage>
  );
}
