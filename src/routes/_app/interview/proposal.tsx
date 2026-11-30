import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Example,
  ExampleCard,
  InterviewPage,
} from "@/components/interview-page";
import { ScreenshotGallery } from "@/components/screenshot-gallery";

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
            Klaus tracks the shop’s air humidity against the range the plan
            gives for the walnut. When the air is consistently out of range,
            Klaus warns the woodworker to check the moisture content of the
            boards before cutting.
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
        The product aim is to bring the physical intelligence API into Klaus
        and get millions of people using physical intelligence.
      </p>
      <p>
        Our ICP is empowered humans: a solo person who owns a physical space and
        is free to change it. We start with consumers in their homes and with
        small businesses:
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

      <ScreenshotGallery
        shots={[
          {
            src: "/proposal/spaces-list.png",
            alt: "The Klaus Spaces list, showing a Woodshop space and an Apartment space with their instructions and devices online.",
          },
          {
            src: "/proposal/woodshop-space.png",
            alt: "The Woodshop space. Its instructions say to cut power if anything dangerous happens, and a finding reports that the table saw tipped over and Klaus cut power at the machine circuit breaker.",
          },
          {
            src: "/proposal/shop-chat.png",
            alt: "A chat asking what's going on in the shop. Klaus reports the tipped-saw finding, compares it with a live frame showing the saw upright and the breaker reading power on, and advises checking the shop in person.",
          },
        ]}
      />

      <h2>Why this fits Anthropic</h2>
      <p>
        <strong>Anthropic sells general intelligence, not point
        solutions.</strong>{" "}
        Spaces is a general harness, not a vertical computer-vision product, so
        each new job it takes on means more model usage, not more product to
        build. It connects to any device through a common protocol, the way MCP
        did for software tools, so Anthropic isn’t the bottleneck for each
        hardware maker.
      </p>
      <p>
        <strong>Induce demand.</strong> I don’t expect
        Spaces to drive a large number of subscriptions directly. There’s an
        enormous product overhang even with today’s text and image
        intelligence. Spaces gives hundreds of millions of people their first
        use of physical intelligence, which raises what they and the industry
        expect, and brings large businesses, where most of the revenue is, to
        the core model through the API.
      </p>
      <p>
        <strong>Anthropic should set the safety bar.</strong> Understanding
        physical spaces at scale and agents acting broadly in the world are
        exceptionally dangerous. Both are also inevitable. For Anthropic’s
        mission, it’s critical that it leads the way and sets a high bar for the
        controls people come to expect.
      </p>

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
      <h3>What about safety?</h3>
      <ul>
        <li>
          <strong>Surveillance of others.</strong> Employees, guests and
          neighbors didn’t opt in. Owners attest that they control the space,
          recording is visibly indicated, and there’s no face recognition or
          tracking of individuals.
        </li>
        <li>
          <strong>Automating harm.</strong> Physical actions can hurt people.
          Klaus takes only the actions the owner’s instructions call for,
          from those each device offers, everything else needs approval, and
          devices keep their own safety interlocks.
        </li>
        <li>
          <strong>Unexpected events.</strong> Klaus will see things nobody asked
          about, such as someone collapsing or a crime in progress. We need a
          policy before launch on what it reports and to whom.
        </li>
        <li>
          <strong>Contested uses.</strong> Some uses are legal but sensitive,
          such as dynamic pricing from foot traffic or scoring employee
          productivity. The usage policy should rule on these up front.
        </li>
        <li>
          <strong>Over-reliance.</strong> With two nines of uptime, Klaus must
          never be anyone’s only smoke detector.
        </li>
      </ul>
    </InterviewPage>
  );
}
