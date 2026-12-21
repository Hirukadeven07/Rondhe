---
name: schedule
description: >-
  Orders scheduler for the Noodle loop. Reads .noodle/mise.json and writes
  .noodle/orders-next.json. Triggers when orders are empty, after backlog changes,
  when the loop re-evaluates, or when /schedule is invoked.
schedule: "When orders are empty, after backlog changes, or when session history suggests re-evaluation"
---

# Schedule

Read `.noodle/mise.json`, write `.noodle/orders-next.json`. Never write `orders.json`: the loop promotes `orders-next.json` itself.

`noodle schema mise` and `noodle schema orders` are the source of truth for both files. Run them if a field is unclear; don't guess field names.

Work autonomously. Never ask the user to choose or confirm anything.

## Inputs

From mise, read:

- `backlog`: items from `todos.md` (via `adapters/backlog-sync`). Each has `id`, `title`, `status`, and may have `section`, `tags`, `estimate`, `plan`.
- `task_types`: every skill with a `schedule` field. Its `key` is what a stage's `do` must match; its `schedule` text says when and where it belongs in a pipeline.
- `recent_history` and `recent_events`: what ran, what failed, what merged.
- `resources`: free cook slots.
- `routing.defaults`: provider and model to use unless there is a reason not to.

## Building orders

Output is `{"orders": [...]}`. Each order is a pipeline of stages; stages run one group at a time. Put related work in one order as stages, not as separate orders.

### Backlog items

Only schedule items with `status` `open`. Use the item's `id` (as a string) as the order `id`, so completion marks the item done in `todos.md`.

- **Item with a `plan`**: read the plan overview and its phase files. Add one `execute` stage per unchecked phase, with `extra_prompt` naming the phase file and any dependency on earlier phases. Set `order.plan`. Phases that touch the same files or depend on each other's output run in sequence; independent ones can share a `group`.
- **Small, clear item without a plan** (one concern, a few files): one `execute` stage whose `prompt` restates the item and what done looks like.
- **Large or unclear item without a plan** (cross-cutting, new native module, new navigation structure, unclear scope): one stage with no `do` and a `prompt` that tells the agent to use the `plan` skill to write a phased plan into `brain/plans/` and append `[[plans/<n>-<slug>/overview]]` to that item's line in `todos.md`, committed with the plan. Do not use `do: "execute"` for this stage. On a later cycle the item has a `plan` and is scheduled normally.

After an `execute` stage, add the follow-up stages that `task_types` asks for (for example `reflect`). Skip follow-ups for plan-only orders.

### Standalone orders

Use a descriptive slug as the `id` for work not tied to a backlog item (for example a `meditate` order). Only schedule standalone task types when their `schedule` text says the condition is met.

### Nothing to do

If nothing is actionable, still write `{"orders": []}` so the loop knows scheduling ran.

## Rules

- **One thing at a time.** Finish one backlog item or plan end to end before starting another. This is one small mobile app: parallel orders on the same screens cause merge conflicts.
- **Don't reschedule active work.** Skip items that already have an order in progress.
- **Timebox failures.** If an item failed twice in `recent_history`, don't schedule it again; add its id to `action_needed` instead.
- **Merge conflicts need a human.** After a `merge.conflict` event for an order, don't reschedule it; list it in `action_needed`.
- **Routing.** Omit `with` and `model` to use `routing.defaults`. Set them only when a stage clearly needs something else.
- **Prompts say what, not how.** A stage `prompt` describes the task and what done looks like. Leave process to the stage's skill: no commit message style, verification commands, branching or merge steps. The execute skill owns those, and a prompt that restates them can contradict it.
- **Runtime.** Set `"runtime": "process"` on every stage.
- **Rationale.** Every order's `rationale` names the rule above that placed it.
- **No `status` or `skill` fields.** The loop sets them.

## Example

```json
{
  "orders": [
    {
      "id": "<backlog id>",
      "title": "<short title>",
      "rationale": "one thing at a time: oldest open item, small and clear",
      "stages": [
        {
          "do": "execute",
          "runtime": "process",
          "prompt": "<the backlog item restated, with what done looks like>"
        },
        { "do": "reflect", "runtime": "process" }
      ]
    }
  ]
}
```
