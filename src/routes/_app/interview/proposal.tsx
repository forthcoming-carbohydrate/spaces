import { createFileRoute, Link } from "@tanstack/react-router";
import { InterviewPage, Status } from "@/components/interview-page";

export const Route = createFileRoute("/_app/interview/proposal")({
  component: ProposalPage,
});

const sources = [
  {
    id: "ring-descriptions",
    label:
      "TechCrunch, “Ring cameras and doorbells now use AI to provide specific descriptions of motion activity” (Jun 25, 2025)",
    href: "https://techcrunch.com/2025/06/25/ring-cameras-and-doorbells-now-use-ai-to-provide-specific-descriptions-of-motion-activity",
  },
  {
    id: "gemini-home",
    label: "Google Home Help, Gemini for Home camera features",
    href: "https://support.google.com/googlehome/answer/15542305",
  },
  {
    id: "parks-2025",
    label:
      "Parks Associates, consumer and SMB market data at Wi-Fi World Congress USA (Apr 10, 2025)",
    href: "https://www.parksassociates.com/blogs/broadband-pr/parks-associates-delivers-critical-end-user-market-data-for-consumer-and-smb-insights-at-wi-fi-world-congress-usa-2025",
  },
  {
    id: "parks-2022",
    label:
      "Parks Associates, “Smart home growth and fragmentation create opportunity for unified control” (Apr 13, 2022)",
    href: "https://www.parksassociates.com/blog/article/smart-home-growth-and-fragmentation-create-opportunity-for-unified-control",
  },
  {
    id: "matter-15",
    label:
      "Connectivity Standards Alliance, “Matter 1.5 introduces cameras, closures and enhanced energy management” (Nov 20, 2025)",
    href: "https://csa-iot.org/newsroom/matter-1-5-introduces-cameras-closures-and-enhanced-energy-management-capabilities/",
  },
  {
    id: "matter-cameras-2026",
    label:
      "The Gadgeteer, “Matter 1.5 cameras, doorbells and home security in 2026” (Jun 3, 2026)",
    href: "https://the-gadgeteer.com/2026/06/03/matter-1-5-cameras-doorbells-home-security-2026/",
  },
  {
    id: "cv-cost",
    label:
      "SmartDev, computer vision cost in manufacturing: pricing breakdown (vendor estimate, updated Mar 27, 2026)",
    href: "https://smartdev.com/computer-vision-cost-manufacturing-complete-cv-system-pricing-breakdown/",
  },
  {
    id: "sba",
    label:
      "SBA Office of Advocacy, Frequently Asked Questions About Small Business (Feb 2026)",
    href: "https://advocacy.sba.gov/wp-content/uploads/2026/02/FINAL_FAQsAboutSmallBusiness_2026_012826.pdf",
  },
  {
    id: "parks-cameras",
    label:
      "Parks Associates via SecurityInfoWatch, US residential security market growing with video and AI (Oct 28, 2025)",
    href: "https://www.securityinfowatch.com/residential-technologies/smart-home/press-release/55326503/parks-associates-parks-associates-finds-us-residential-security-market-growing-and-evolving-with-video-and-ai-innovations",
  },
  {
    id: "smb-retail-cameras",
    label:
      "Security Magazine, “54% of SMB retailers have installed security cameras in the past year” (Dec 18, 2023)",
    href: "https://www.securitymagazine.com/articles/100263-54-of-smb-retailers-have-installed-security-cameras-in-the-past-year",
  },
  {
    id: "cisco-iot",
    label:
      "Cisco, “Cisco survey reveals close to three-fourths of IoT projects are failing” (May 22, 2017)",
    href: "https://newsroom.cisco.com/c/r/newsroom/en/us/a/y2017/m05/cisco-survey-reveals-close-to-three-fourths-of-iot-projects-are-failing.html",
  },
  {
    id: "claude-vision",
    label: "Anthropic, Vision documentation",
    href: "https://platform.claude.com/docs/en/build-with-claude/vision",
  },
  {
    id: "claude-pricing",
    label: "Anthropic, Pricing",
    href: "https://platform.claude.com/docs/en/about-claude/pricing",
  },
  {
    id: "gemini-video",
    label: "Google AI Studio, Video understanding",
    href: "https://aistudio.google.com/docs/video-understanding",
  },
  {
    id: "gemini-pricing",
    label: "Google AI Studio, Pricing",
    href: "https://aistudio.google.com/docs/pricing",
  },
  {
    id: "artificial-analysis",
    label: "Artificial Analysis, model leaderboard (accessed Nov 29, 2026)",
    href: "https://artificialanalysis.ai/leaderboards/models",
  },
  {
    id: "claude-status",
    label: "Claude status page, 90-day uptime (accessed Nov 29, 2026)",
    href: "https://status.claude.com/",
  },
  {
    id: "franka",
    label: "Franka Robotics, control interface overview",
    href: "https://frankarobotics.github.io/docs/overview.html",
  },
  {
    id: "helix",
    label: "Figure, “Helix: a vision-language-action model” (Feb 20, 2025)",
    href: "https://www.figure.ai/news/helix",
  },
  {
    id: "gemini-robotics",
    label:
      "Gemini Robotics Team, “Gemini Robotics: bringing AI into the physical world” (arXiv 2503.20020, Mar 2025)",
    href: "https://arxiv.org/abs/2503.20020",
  },
  {
    id: "compaction",
    label: "Claude Code docs, How Claude Code works (context compaction)",
    href: "https://code.claude.com/docs/en/how-claude-code-works",
  },
  {
    id: "s1",
    label: "Anthropic PBC, Form S-1/A Amendment No. 3 (Nov 17, 2026)",
    href: "https://www.sec.gov/Archives/edgar/data/2130357/000162828026074338/anthropicpbc-sx1ax3.htm",
  },
  {
    id: "series-g",
    label: "Anthropic, Series G announcement (Feb 12, 2026)",
    href: "https://www.anthropic.com/news/anthropic-raises-30-billion-series-g-funding-380-billion-post-money-valuation",
  },
  {
    id: "aaif",
    label:
      "Linux Foundation, formation of the Agentic AI Foundation (Dec 9, 2025)",
    href: "https://www.linuxfoundation.org/press/linux-foundation-announces-the-formation-of-the-agentic-ai-foundation",
  },
  {
    id: "menlo",
    label: "Menlo Ventures, State of Enterprise AI report (Nov 3, 2026)",
    href: "https://menlovc.com/wp-content/uploads/2026/11/menlo_ventures_enterprise_ai_report-2026-110326.pdf",
  },
  {
    id: "a16z",
    label:
      "a16z, “Leaders, gainers and unexpected winners in the enterprise AI arms race” (Jan 30, 2026)",
    href: "https://a16z.com/leaders-gainers-and-unexpected-winners-in-the-enterprise-ai-arms-race/",
  },
  {
    id: "gemini-robotics-2",
    label: "Google DeepMind, Gemini Robotics 2 (Jul 30, 2026)",
    href: "https://deepmind.google/blog/gemini-robotics-2-brings-whole-body-intelligence-to-robots/",
  },
  {
    id: "pi-06",
    label: "Physical Intelligence, π*0.6 (arXiv 2511.14759, Nov 18, 2025)",
    href: "https://arxiv.org/abs/2511.14759",
  },
  {
    id: "groot-2",
    label: "NVIDIA GEAR Lab, GR00T 2 (Nov 2026)",
    href: "https://research.nvidia.com/labs/gear/gr00t-2",
  },
  {
    id: "bipa-amendment",
    label:
      "Faegre Drinker, Illinois governor signs law limiting BIPA damages (Aug 2024)",
    href: "https://www.faegredrinker.com/en/insights/publications/2024/8/illinois-governor-signs-law-that-limits-damages-recoverable-under-the-biometric-information-privacy-act",
  },
  {
    id: "facebook-bipa",
    label:
      "Orrick InfoBytes, court approves $650M biometric privacy settlement (Mar 4, 2021)",
    href: "https://infobytes.orrick.com/2021-03-04/court-approves-650-million-biometric-privacy-class-action-settlement/",
  },
  {
    id: "meta-texas",
    label:
      "Texas Public Radio, Texas and Meta agree to $1.4B settlement (Jul 30, 2024)",
    href: "https://www.tpr.org/news/2024-07-30/texas-and-tech-giant-meta-agree-to-1-4-billion-settlement-over-violation-of-state-privacy-laws",
  },
  {
    id: "eu-ai-act",
    label: "EU AI Act, Article 5: prohibited AI practices (unofficial text)",
    href: "https://artificialintelligenceact.eu/article/5/",
  },
  {
    id: "ring-familiar-faces",
    label: "Ring Support, Familiar Faces",
    href: "https://www.ring.com/support/articles/z3yhg/familiar-faces",
  },
  {
    id: "markey-ring",
    label:
      "Sen. Ed Markey, statement on Ring facial recognition (Dec 10, 2025)",
    href: "https://www.markey.senate.gov/news/press-releases/just-in-time-for-holiday-deliveries-sen-markeys-probe-exposes-amazons-alarming-privacy-violations-with-facial-recognition-technology-in-ring-doorbell",
  },
  {
    id: "ct-monitoring",
    label:
      "Connecticut General Statutes §31-48d, electronic monitoring of employees",
    href: "https://www.cga.ct.gov/current/pub/chap_557.htm",
  },
  {
    id: "rcfp",
    label:
      "Reporters Committee for Freedom of the Press, Reporter’s Recording Guide",
    href: "https://www.rcfp.org/introduction-to-reporters-recording-guide/",
  },
  {
    id: "fairhurst",
    label: "Fairhurst v Woodard, Oxford County Court judgment (Oct 12, 2021)",
    href: "https://www.judiciary.uk/wp-content/uploads/2021/10/Fairhurst-v-Woodard-Judgment.pdf",
  },
  {
    id: "apple-fall",
    label: "Apple Support, Use fall detection with Apple Watch",
    href: "https://support.apple.com/en-us/108896",
  },
  {
    id: "frost-adt",
    label: "Security Sales, ADT prevails in wrongful death suit (Jan 28, 2020)",
    href: "https://www.securitysales.com/news/adt-prevails-wrongful-death-suit/106984/",
  },
  {
    id: "ftc-pricing",
    label:
      "FTC, surveillance pricing study indicates wide range of personal data used (Jan 17, 2025)",
    href: "https://www.ftc.gov/news-events/news/press-releases/2025/01/ftc-surveillance-pricing-study-indicates-wide-range-personal-data-used-set-individualized-consumer",
  },
  {
    id: "kroger-letter",
    label:
      "Sens. Warren and Casey, letter to Kroger on electronic shelving (Aug 5, 2024)",
    href: "https://www.warren.senate.gov/imo/media/doc/warren_casey_letter_to_kroger_re_electronic_shelving_and_price_gouging.pdf",
  },
  {
    id: "maryland-pricing",
    label:
      "Office of Gov. Wes Moore, signing of grocery surveillance pricing ban (Apr 28, 2026)",
    href: "https://governor.maryland.gov/news/press-releases/governor-moore-signs-legislation-protect-marylanders-pocketbooks-grocery-stores-safeguard-voting",
  },
  {
    id: "ca-ab701",
    label:
      "Office of Gov. Gavin Newsom, signing of AB 701 warehouse worker protections (Sep 22, 2021)",
    href: "https://www.gov.ca.gov/2021/09/22/governor-newsom-signs-nation-leading-legislation-expanding-protections-for-warehouse-workers/",
  },
  {
    id: "quota-laws",
    label:
      "Littler, “Warehouse quota notice laws: Connecticut joins the club” (Mar 10, 2026)",
    href: "https://www.littler.com/news-analysis/asap/warehouse-quota-notice-laws-connecticut-joins-club",
  },
  {
    id: "ico-serco",
    label:
      "UK ICO, ICO orders Serco Leisure to stop using facial recognition technology (Feb 23, 2024)",
    href: "https://ico.org.uk/about-the-ico/media-centre/news-and-blogs/2024/02/ico-orders-serco-leisure-to-stop-using-facial-recognition-technology/",
  },
  {
    id: "agent-sdk",
    label:
      "Anthropic, “Building agents with the Claude Agent SDK” (Sep 29, 2025)",
    href: "https://claude.com/blog/building-agents-with-the-claude-agent-sdk",
  },
] as const;

type SourceId = (typeof sources)[number]["id"];

function Cite({ ids }: { ids: Array<SourceId> }) {
  return (
    <sup className="ml-0.5 font-sans text-[11px]">
      {ids.map((id, i) => {
        const n = sources.findIndex((s) => s.id === id) + 1;
        return (
          <span key={id}>
            {i > 0 && ","}
            <a href={`#source-${id}`}>{n}</a>
          </span>
        );
      })}
    </sup>
  );
}

function ProposalPage() {
  return (
    <InterviewPage>
      <h1>Claude Spaces</h1>
      <Status>Product proposal · Draft</Status>
      <p>
        Claude Spaces is an AI workspace for people who own physical spaces. It
        gives Claude direct, persistent access to a physical environment, so it
        can investigate problems, direct automation, and complete digital work
        grounded in what’s happening in the room.
      </p>
      <p>
        Owners connect their existing setup to a persistent workspace: cameras
        and other sensors, connected machines, and the tools and MCP servers
        they already use (documents, email, suppliers, point of sale). Spaces is
        the product that puts{" "}
        <Link to="/interview/capability">zero-shot physical intelligence</Link>{" "}
        in front of the people who will get the most out of it first.
      </p>

      <h2>The problem</h2>
      <p>
        Running a physical space is mostly noticing: stock running low, a saw
        left on, dust building up, a leak under the sink. AI has become fluent
        in everything that’s written down, but it can barely see any of this.
        The tools owners have today don’t help much:
      </p>
      <ul>
        <li>
          <strong>Cameras see clips, not the space.</strong> Most cameras still
          alert on raw motion and leave the owner to work out what happened. The
          newest AI features, such as Ring’s video descriptions
          <Cite ids={["ring-descriptions"]} /> and Gemini for Home
          <Cite ids={["gemini-home"]} />, describe individual clips inside one
          vendor’s paid app. They can’t reason across the rest of the space or
          act on what they see.
        </li>
        <li>
          <strong>Smart devices are siloed.</strong> US internet households own
          17 connected devices on average
          <Cite ids={["parks-2025"]} />, typically bought one at a time from
          different vendors and hard to integrate
          <Cite ids={["parks-2022"]} />. Matter is closing the gap for device
          control, but it only added cameras in November 2025
          <Cite ids={["matter-15"]} />, and by mid-2026 only SmartThings
          supported them <Cite ids={["matter-cameras-2026"]} />. It standardizes
          control, not reasoning or automation across devices.
        </li>
        <li>
          <strong>Bespoke vision systems only work at scale.</strong> A custom
          industrial vision pilot typically costs $50k–100k and a full
          deployment $150k–500k+, plus labeling and retraining for each new task
          (vendor estimate)
          <Cite ids={["cv-cost"]} />.
        </li>
      </ul>
      <p>
        Meanwhile, the digital work around a space (ordering, logging,
        scheduling, customer email, insurance) lives in tools Claude already
        uses, cut off from what’s happening on the floor.
      </p>

      <h2>Who it’s for</h2>
      <p>
        <strong>Ideal customer profile:</strong> we want to pair Claude with an
        invested and empowered human, someone who owns the outcome for a space
        and is free to change how it’s run. That’s why we start with:
      </p>
      <ul>
        <li>
          <strong>Small businesses:</strong> owner-operated workshops, cafés,
          studios, small retail and clinics. There are 36.2 million small
          businesses in the US, and 82% of them have no employees
          <Cite ids={["sba"]} />. One person wears every hat, and the space is
          the business.
        </li>
        <li>
          <strong>Homes:</strong> homeowners and people with private spaces they
          control, where ownership and consent are clear.
        </li>
      </ul>
      <p>
        These users already own the hardware. A third of US internet households
        own a smart camera
        <Cite ids={["parks-cameras"]} /> and 45% own a smart home device
        <Cite ids={["parks-2025"]} />, and 54% of small retailers installed or
        updated security cameras in a single year
        <Cite ids={["smb-retail-cameras"]} />. They make their own purchasing
        decisions and will put up with a v1. They’re the Spaces equivalent of
        the software engineer who adopted Claude Code: one person who can
        reshape their own work around an agent.
      </p>
      <p>
        We avoid starting in enterprise facilities, where the buyer isn’t the
        user and every deployment becomes an integration project. Surveys have
        found most enterprise IoT initiatives stall at proof of concept
        <Cite ids={["cisco-iot"]} />.
      </p>

      <h2>What it does</h2>
      <p>
        Examples from the prototype’s two spaces, a woodshop and an apartment:
      </p>
      <ul>
        <li>
          <strong>Investigate.</strong> “Why did air quality spike this
          afternoon?” Claude checks the shop camera’s history, sees the table
          saw ran with the dust collector off, and answers with the frames to
          prove it.
        </li>
        <li>
          <strong>Anticipate.</strong> Claude notices a walnut offcut left on
          the saw table before the next cut, or crumbs building up around the
          kitchen counter, and raises it before it becomes a problem.
        </li>
        <li>
          <strong>Act.</strong> Claude sends the robot vacuum to the kitchen, or
          has the bench arm clear the offcut, using actions the devices describe
          themselves.
        </li>
        <li>
          <strong>Do the digital work.</strong> Claude reorders sandpaper when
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
          parameters, so Claude can call them as tools without any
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
          delegation, plus proactive messages when Claude decides something
          needs attention, scoped by the owner’s standing instructions.
        </li>
        <li>
          <strong>Tools beyond the room.</strong> Standard MCP connectors, so
          things Claude observes turn into digital work.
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
        share of Claude-initiated messages that owners act on rather than
        dismiss, and the number of distinct jobs per space. Breadth of jobs is
        the thesis, so it’s the metric that matters most.
      </p>

      <h2>Engineering tradeoffs</h2>
      <ul>
        <li>
          <strong>Continuous video is expensive.</strong> A 640×360 frame is
          about 300 tokens on Claude
          <Cite ids={["claude-vision"]} />, so one camera at 1 fps sends 26
          million input tokens a day. That costs about $100 a day on Opus 5.5
          and $52 on Sonnet 5.5, and six times as much at 6 fps
          <Cite ids={["claude-pricing"]} />. Small models are far cheaper (about
          $2.60 a day on Haiku 5.5 and $4.50 on Gemini 3.8 Flash
          <Cite ids={["gemini-video", "gemini-pricing"]} />
          ), but costs multiply with every camera. So the gateway runs cheap
          change detection and sends sampled frames and events, and the model
          decides when it needs a closer look (a fresh snapshot, a higher frame
          rate, another angle). The model’s proactive agency doubles as our main
          cost lever.
        </li>
        <li>
          <strong>Latency and uptime.</strong> Frontier models take several
          seconds to return a reasoned answer today
          <Cite ids={["artificial-analysis"]} />, and the Claude API ran at
          99.80% uptime over the last 90 days, about four hours down per quarter{" "}
          <Cite ids={["claude-status"]} />. Even the ~500 ms we forecast for
          late 2027 is far too slow to close a control loop: robot arms take
          commands at 1 kHz
          <Cite ids={["franka"]} />, and systems like Helix and Gemini Robotics
          pair a slow reasoning model with a fast controller on the robot,
          running at 200 Hz and 50 Hz
          <Cite ids={["helix", "gemini-robotics"]} />. Spaces uses the same
          split: the vacuum navigates itself, so Claude says “clean the
          kitchen,” not “turn left.”
        </li>
        <li>
          <strong>Memory.</strong> Raw footage won’t fit in context. Space state
          is a structured summary with pointers back to frames, compacted over
          time the same way Claude Code compacts long sessions
          <Cite ids={["compaction"]} />.
        </li>
        <li>
          <strong>Privacy as architecture.</strong> Frames stay on the gateway
          unless the model asks for them, owners control retention, and nothing
          leaves the space just to be stored.
        </li>
      </ul>

      <h2>Why Anthropic</h2>
      <p>Guiding principles:</p>
      <ul>
        <li>
          <strong>Sell intelligence, not point solutions.</strong> 79% of
          Anthropic’s revenue is usage-based, mostly from businesses building on
          Claude
          <Cite ids={["s1"]} />. Spaces is a general harness, not a vertical
          computer-vision product, so each new job it takes on means more model
          usage, not more product to build.
        </li>
        <li>
          <strong>No hardware, and no waiting on OEMs.</strong> It works with
          devices people already own. The device protocol makes it cheap for
          OEMs to opt in, but nothing depends on them doing so.
        </li>
        <li>
          <strong>Pair with an empowered human.</strong> Claude Code grew to
          over $2.5B in run-rate revenue by pairing with software engineers
          <Cite ids={["series-g"]} />. Spaces serves a person with a similarly
          flexible role, not a single job function or task.
        </li>
        <li>
          <strong>Not a profit center on its own.</strong> The goal isn’t plan
          upgrades for the harness. Success is measured in API demand from
          individuals and especially businesses.
        </li>
      </ul>
      <p>
        There’s an enormous product overhang even with today’s text and image
        intelligence. Spaces exists to create demand for physical intelligence
        as the capability arrives, and to pull OEMs, other labs and developers
        toward a common way of exposing devices to models. MCP did this for
        software tools: it’s now supported by ChatGPT, Gemini and Microsoft
        Copilot and governed by the Linux Foundation
        <Cite ids={["aaif"]} />. (“Standard” is used loosely here. Part of the
        point of general intelligence is that it can work without one.)
      </p>
      <p>
        Trust should matter more here than anywhere else Claude operates. A
        model watching your home or business is a far more intimate product than
        a chatbot. Anthropic positions safety as a reason to choose Claude,
        though enterprise surveys so far credit its lead to model capability,
        especially coding
        <Cite ids={["menlo", "a16z"]} />. Spaces is where safety could become
        the deciding factor.
      </p>

      <h2>Taken to its full potential</h2>
      <ul>
        <li>
          <strong>An open device protocol.</strong> Any OEM or hobbyist can make
          a device Claude-ready, just as more than 10,000 MCP servers have been
          published for software tools
          <Cite ids={["aaif"]} />.
        </li>
        <li>
          <strong>From one space to many.</strong> The same harness can serve a
          franchise owner, a property manager or a school district once trust is
          established with single spaces.
        </li>
        <li>
          <strong>Robots are just another device.</strong> Manipulation is
          improving fast: Gemini Robotics 2 controls whole humanoids and
          dexterous hands
          <Cite ids={["gemini-robotics-2"]} />, π*0.6 more than doubled
          throughput on hard real-world tasks
          <Cite ids={["pi-06"]} />, and GR00T 2 reaches 95% success on new tasks
          from five demonstrations
          <Cite ids={["groot-2"]} />. A Space that only watched can start to
          act, with the owner’s trust already in place. Success on dexterous
          tasks still ranges from about 30% to 90%
          <Cite ids={["gemini-robotics-2"]} />, so acting would be unlocked task
          by task.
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
          neighbors are affected but didn’t opt in. Face recognition carries
          real legal risk: Illinois allows up to $5,000 per biometric privacy
          violation <Cite ids={["bipa-amendment"]} />, which led to a $650M
          Facebook settlement
          <Cite ids={["facebook-bipa"]} />; Texas won $1.4B from Meta
          <Cite ids={["meta-texas"]} />; and the EU AI Act bans building face
          databases from CCTV footage
          <Cite ids={["eu-ai-act"]} />. Ring’s Familiar Faces isn’t offered in
          Illinois, Texas or Portland
          <Cite ids={["ring-familiar-faces"]} /> and drew criticism from Sen.
          Markey <Cite ids={["markey-ring"]} />. Connecticut requires written
          notice before camera monitoring of employees
          <Cite ids={["ct-monitoring"]} />, about 11 states require everyone’s
          consent to record audio
          <Cite ids={["rcfp"]} />, and a UK court found a homeowner’s Ring
          cameras unlawfully recorded a neighbor’s audio
          <Cite ids={["fairhurst"]} />. In v1, owners attest that they control
          the space, recording is visibly indicated, there is no face
          recognition or tracking of individuals, and Claude declines to operate
          in spaces the owner doesn’t control.
        </li>
        <li>
          <strong>Automating harm.</strong> Physical actions can hurt people.
          Approval gates and per-device action allowlists come first, and
          devices keep their own safety interlocks.
        </li>
        <li>
          <strong>Unexpected events.</strong> Claude will see things nobody
          asked about, such as someone collapsing or a crime in progress.
          Consumer devices already escalate some of these: Apple Watch calls
          emergency services after a fall if the wearer doesn’t respond
          <Cite ids={["apple-fall"]} />. No law yet says whether an AI that saw
          an emergency had to act, and alarm-company case law suggests clear
          contract terms decide liability
          <Cite ids={["frost-adt"]} />. We need a deliberate policy before
          launch on what Claude surfaces, to whom, and how it avoids implying
          it’s a monitoring service.
        </li>
        <li>
          <strong>Contested uses.</strong> Some uses are legal but sensitive.
          The FTC found retailers use data down to mouse movements to set
          individual prices
          <Cite ids={["ftc-pricing"]} />, senators questioned Kroger over plans
          for facial recognition at digital shelf displays
          <Cite ids={["kroger-letter"]} />, and Maryland banned surveillance
          pricing at grocers in 2026
          <Cite ids={["maryland-pricing"]} />. On productivity scoring,
          California and at least six other states now regulate warehouse quotas{" "}
          <Cite ids={["ca-ab701", "quota-laws"]} />, and the UK’s privacy
          regulator ordered Serco to stop tracking staff attendance with face
          and fingerprint scans
          <Cite ids={["ico-serco"]} />. We should draw these lines in the usage
          policy up front, not after the press cycle.
        </li>
        <li>
          <strong>Over-reliance.</strong> Even at 99.8% uptime, Spaces must
          never be anyone’s only smoke detector.
        </li>
      </ul>

      <h2>F.A.Q.</h2>
      <h3>Why build this within Claude?</h3>
      <p>
        Anthropic is a platform company that ultimately sells intelligence. Even
        products like Claude Code are intelligence specialized to a domain, and
        Claude Code is increasingly less about coding and more a great
        general-purpose agent harness with persistence. Its SDK was renamed the
        Claude Agent SDK for exactly that reason
        <Cite ids={["agent-sdk"]} />, and Claude Cowork extends the same
        architecture to knowledge work
        <Cite ids={["s1"]} />.
      </p>
      <p>
        Anthropic reached an ~$81B annualized revenue run-rate with about 5,300
        employees <Cite ids={["s1"]} /> by shipping general solutions, not by
        selling B2B SaaS. That trend will continue because general intelligence
        is broadly applicable. Claude is already that general intelligence, so
        physical spaces belong inside the existing Claude ecosystem, not in a
        separate product.
      </p>
      <h3>Why not partner with a camera or smart-home OEM?</h3>
      <p>
        An OEM partnership would tie Spaces to one vendor’s hardware and
        roadmap, which is exactly the siloing owners suffer from today. Owners
        have mixed fleets. Spaces is valuable because it sees across all of
        them, and OEMs can still opt in through the protocol.
      </p>

      <h2>Sources</h2>
      <ol className="font-sans text-sm leading-5 [overflow-wrap:anywhere]">
        {sources.map((s) => (
          <li key={s.id} id={`source-${s.id}`} className="scroll-mt-16">
            <a href={s.href} target="_blank" rel="noreferrer">
              {s.label}
            </a>
          </li>
        ))}
      </ol>
    </InterviewPage>
  );
}
