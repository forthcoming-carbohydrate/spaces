> **WORK IN PROGRESS**

# Product proposal

I've built a first prototype of **Klaus Spaces**, bringing zero-shot intelligence to the physical world. Klaus Spaces give Klaus the ability to understand and act proactively with what's happening in the real world.

## The problem

Physical-world intelligence has so far been specialized to individual use cases. Autonomous driving, robotics and industrial robots understand the physical world well, but each one needs its own models, datasets and engineering team.

Digital intelligence used to work the same way. Before LLMs, many problems were tractable with traditional machine learning, but each needed a specialized model, dataset and team. LLMs made zero-shot intelligence widely available, and applications that hadn't been worth building became practical.

We want to bring zero-shot physical intelligence to everyone, not only to those with their own datasets and engineering teams, starting with individuals and small practitioners at home and in small businesses.

## The product

![Devices and owner instructions feed into a Klaus Space, which produces findings and actions; findings go to Klaus, which talks back to the Space](../public/proposal/klaus-space-diagram.png)

A Klaus Space is a digital companion to a physical space, such as a workshop, a home or a studio. It's made up of:

- **Devices:** the cameras, sensors and connected machines in the place. Each device describes its readings and the actions it supports.
- **Instructions:** the owner's standing guidance in plain language: how the place runs, its rules, and what to watch for.
- **Findings:** what Klaus has noticed, each tied to the device that saw it and the time it happened.
- **Actions:** what Klaus can tell the devices to do.

> **Example: Home woodshop**
>
> - **Devices:** a shop camera, a bench camera, an air quality monitor, a bench arm, a dehumidifier and a smart breaker panel that can cut power to the machines.
> - **Instructions:** "I'm building a walnut side table from this plan."
> - **Findings:** Klaus follows the build and notices when a step is skipped, such as gluing the aprons before dry-fitting the legs. It keeps track of stock, such as only two sheets of 220-grit sandpaper left. It checks the shop's humidity against what the plan says the walnut needs. It also watches for danger without being told to, such as someone at the table saw without eye protection.
> - **Actions:** to take stock, Klaus has the bench arm move a camera along the lumber rack and shelves. If humidity drifts out of range, it turns on the dehumidifier. If it sees smoke, fire or someone hurt, it cuts power to the machines at the breaker panel.
>
> Away from the shop, the owner can ask from their phone, "Do I have enough walnut for a second table?", and Klaus answers from the latest count.

## Who it's for

We want to pair Klaus with an invested and empowered human, someone who owns the outcome of a physical space and is free to change how it's run. That's why we start with:

- **Homes:** homeowners and people with private spaces they control, where ownership and consent are clear.
- **Small businesses:** owner-operated workshops, cafés, studios, small retail and clinics. One person wears every hat, and the space is the business.

These users already own cameras, sensors and other devices, make their own purchasing decisions, and have no option for general physical intelligence.

## Why this fits Anthropic

Guiding principals

- Not a point solution to a specific, deep problem. Anthropic makes their money selling API intelligence
- Standards, not hardware partnerships: Anthropic shouldn't be in the business of working with lots of hardware manufacturers. It builds the standards and the general intelligence that can connect to any device, so it isn't the bottleneck for each one.
- Pairs with an invested, empowered human with substantial role flexibility (see Claude Code x Software Engineer). Not a single job function or task. (Also see #1, Anthropic sells intelligence not solutions, modulo Ode)
- Not a profit center on its own: the goal isn't plan upgrades. It's to raise the level of spatial intelligence everyone expects. We start with the people we can reach directly, individuals and small businesses. Millions of people using general spatial intelligence will raise what the industry imagines and expects, and that brings large businesses, where most of the revenue is, to the core model through the API.

There is enormous product overhand even with text-based intelligence. The goal of this product is to induce demand for the new model capabilities, and also induce the introduction of standards across OEMs, AI labs, etc. (Idk we we actually need “standards” since the whole point of AI is we dont really need that, but I use teh term loosely).

A model watching a home or business is far more intimate than a chatbot, and the first products in this space will set what people expect. Anthropic should set the safety bar from the start, because the companies that move first may not.

Its a fit for Anthropic if its general purpose, drives businesses to consume more API


## F.A.Q.

**Why within Claude?**: Anthropic is a platform company that ultimately sells intelligence. Products like Claude Code started in a specialized domain. Increasingly, Claude Code is less about coding and more a great general-purpose intelligence harness.

We should lean into that further by making Claude and Claude Code more powerful, not by adding new product surfaces. See Claude Design → Artifacts.
 Anthropic has 30B+ in revenue, huge growth, with a couple of thousand employees by shipping general solutions, not selling B2B SaaS software.
trend will continue continue, as general intellgience is broadly applicable. Claude already is that broad, general intelligence so *of course* it should be within the existing Claude ecosystem.


**Safety**:
Illegal:
~Objective harm: Spying on others, automating harm, unexpected events (e.g. someone collapses / commits a crime and Claude detects it), used in non-owned spaces,
Subjective harm (how to navigate politically): automating dynamic pricing in stores, 