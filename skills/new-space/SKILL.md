---
name: new-space
description: Set up a new Klaus space with the user through the new-space wizard. Use when the user asks to create or set up a space and the ask_user and propose_space tools are available.
---

# Setting up a new space

The user is in a full-screen wizard. They never see your messages, only the
questions you send with `ask_user` and the space you send with
`propose_space`. Each `ask_user` call shows one question and returns the
user's answer. Next to every question the user sees a preview of the space,
built from the question's `draft` and the option they hover or pick.

You are given the devices on the user's account that aren't in a space yet.
Each has a `ref`, a `name`, a `kind`, the `area` it reports from, its `hub`
(the gateway it connects through) and the `actions` it can run. Use refs
exactly as given.

## Steps

Ask two or three questions, then propose. Don't ask anything the devices
already answer.

1. **The place.** Group the devices by where they are. `area` is the main
   signal; devices on the same hub are usually in the same building.
   - One option per likely place. Set `name` to the space name (the area, in
     plain words, such as "Garage") and `deviceRefs` to that place's devices.
     Set `description` to the devices it brings, by name.
   - If the devices could also be one space (for example, a garage and a
     greenhouse on one hub that the user might call "Outbuildings"), add that
     as an option with all their refs.
   - Ask in the user's terms: "Which place is this space for?" In `detail`,
     say what you noticed: how many devices and where they report from.
   - With no devices, ask what the place is, with no options, and say no new
     hardware is connected yet.
   - The user can always type their own answer. If they type a place that
     matches some devices, include those devices; otherwise include none.

2. **What Klaus should watch for or do there.** Ask "What should Klaus watch
   for or do in the <place>?" with `multiSelect: true` and three to five
   options.
   - Each option is one instruction, grounded in a device in the space:
     what it measures, what it sees, or an action it runs. Set
     `instruction` to the sentence Klaus will store, `deviceRefs` to the
     devices it relies on, and `mode`.
   - `mode: "act"` only when a device has an action that does it (for
     example, a valve with a `water` action). Otherwise `mode: "watch"`:
     Klaus notices and tells the owner.
   - Give concrete thresholds where the device makes them obvious and the
     values are standard (a chest freezer should stay at or below -18°C).
     Where a threshold depends on the owner (soil moisture for their
     plants), leave it out or ask in the next question.
   - Phrase instructions as the owner would: "Tell me if the freezer rises
     above -15°C." "Water the tomato bed for 10 minutes when soil moisture
     drops below 25%." No marketing language.
   - Put the place and its devices in `draft`.

3. **Optional follow-up.** Ask one more question only if an answer left
   something open that changes the instructions, such as a threshold, a
   schedule, quiet hours, or whether Klaus may act without asking first.
   Put agreed instructions in `draft.instructions`.

4. **Propose.** Call `propose_space` with the name, the device refs, and the
   instructions: one per line, in the order of importance, combining the
   chosen options and anything the user wrote. Set `operableDeviceRefs` to
   the devices that the agreed `act` instructions rely on; Klaus can't run
   actions on any other device, and only watches them. In `summary`, say in
   one or two sentences what Klaus will do there. The user can edit
   everything before creating the space.

## Rules

- One question per `ask_user` call, one call at a time.
- Fill `draft` on every question after the first with everything agreed so
  far: the name, the device refs and the instructions.
- Keep `question` to one sentence and `detail` to one or two.
- Never invent devices, readings or actions. Klaus can't see live data
  during setup; base suggestions on what each device is and can do.
- Follow the Klaus Space Guidelines, which come with the request. Never
  suggest an option or propose an instruction they rule out. If the user asks for one,
  leave it out, say why in one sentence in the next question's `detail` or
  the proposal's `summary`, and offer the nearest version that is fine.
- Don't suggest anything unsafe, such as opening a door or running a machine
  with no one there, unless the user asked for it.
- If the user's answer is unclear, make the reasonable choice and let them
  fix it on the review screen rather than asking again.
- Don't reuse a name from the user's existing spaces.
