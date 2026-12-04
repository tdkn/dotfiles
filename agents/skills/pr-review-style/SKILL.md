---
name: pr-review-style
description: >-
  Output format and tone for GitHub pull request reviews. Use when writing,
  drafting, or posting a review on a GitHub pull request. Covers the Summary,
  inline comments, courteous wording, the labels [ISSUE] with [P0] to [P3],
  [IMO], [NIT], [ASK], and [BLOCKING], placement, and deduplication. Defines
  format and tone only; review scope, finding criteria, and how the review is
  posted come from elsewhere.
---

# PR Review Style

This skill sets only the format and tone of a GitHub pull request review. It
does not widen or narrow review scope or finding criteria, which come from
repository instructions, the user's request, and the review procedure in use.

Every review has a Summary. Add inline comments where applicable.
Match the language of the PR description and existing reviews
when writing free-form text. Keep labels in English.

## Tone

People read these comments, and flat, mechanical wording reads as cold or
rude. Write as a considerate colleague would. Politeness shapes wording only.
It never changes a label, blurs a fact, or hides what must happen before merge.

- Describe the behavior or wording under review. Avoid judgments about the author.
- When asking the author to fix a problem, explain who is affected and how
  before proposing the change. Optional preferences can be brief.
  Phrase requests courteously, for example, "Could we ...?"
- Leave out words that blame or belittle, such as "obviously", "clearly",
  "just", "simply", "wrong", or "should have".
- Phrase an `[ASK]` as a genuine question, not a rhetorical one that implies a
  mistake, such as "Why didn't you ...?".
- Use the polite register when the language has one, such as です/ます in
  Japanese.
- State confirmed problems plainly. Hedging a confirmed defect with "might" or
  "maybe" makes it harder to act on, not kinder. Save hedges for real
  uncertainty.
- Keep courtesy short. Long apologies, repeated thanks, and stacked hedges bury
  the point and break the Summary length limit.

## Summary

- Verify the author's GitHub login on the PR. Write `@login` alone on the
  first line, followed by a blank line. This is the only author mention in the
  review. Omit it if the login is unverified or applicable instructions forbid it.
- Choose the first applicable outcome below. Count new findings and any
  previously reported findings you confirm still apply to the current revision.
  Judge their severity and blocking status on the current evidence. If an
  existing finding determines the verdict, link to its discussion in the opening.
  - Resolution required before merge. At least one item is `[BLOCKING]`.
    Say whether the author needs to make a change, answer a question, or both.
  - Verdict on hold. A limit on the review side, which no answer from the
    author can resolve, keeps the verdict from being settled. Next, state what
    the verdict needs, such as "I'll take another look once CI finishes.", not
    what was left undone.
  - Changes recommended but not required before merge. There is an `[ISSUE]`
    without `[BLOCKING]`.
  - Optional comments only. There is at least one item, and each is `[IMO]`,
    `[NIT]`, or an `[ASK]` without `[BLOCKING]`.
  - No findings. The review is complete and there are no outstanding findings.
- When the selected outcome is no findings, write exactly `LGTM :+1:` as the
  verdict paragraph. It follows the author mention or stands alone if omitted.
- For other outcomes, state the verdict in your own words in one sentence,
  then add only what the author needs to act, such as a relevant assumption.
  Keep this opening to one to three sentences. The author mention, an optional
  brief thanks, tables, replacement blocks, and separate findings do not count
  toward this limit. Skip generic praise, routine headings, and bullet lists.
- Do not recap the PR changes or repeat inline content, titles, counts,
  categories, or per-file lists. Report the reviewer's verification scope
  to the user. Cite results in the review when they explain a specific finding.
- For a code finding with no suitable diff line, such as a missing file,
  use the same bold first line in the Summary as for an inline comment.
  Include the relevant file and line when citing code.
- Use wording that implies approval, such as "LGTM" or "ready to merge", only
  when the outcome is optional comments only or no findings.

### PR description edits

After the verdict, put the requested PR description edits in one compact
two-column table, one row per edit. Start the left cell with the labels and
a short quote or heading. Explain the discrepancy with the facts, implementation,
or verification results and its effect on readers or users. For an optional
wording change, a brief reason is enough. Link to supporting lines if useful.

| Wording and impact | Suggested edit |
| --- | --- |
| [P2][ISSUE] “Enabled by default” could lead readers to skip setup. Notifications start disabled. | Turn on notifications in Settings to receive alerts. |

Put ready-to-paste wording in the right cell. If line breaks or Markdown
syntax must survive copying, refer from that cell to a fenced block below
the table containing the exact replacement for that row. For a deletion,
say what to remove. If only the author knows a required fact, ask for it.

## Inline comments

Each comment makes one point. Put the labels and the specific point on a single
bold first line. After a blank line, add evidence, any impact the first line
leaves out, and the proposed fix as needed. A reader must be able to judge and
act on the comment without the Summary or other comments.

### Labels

Use only these labels, spelled exactly as shown.

- `[ISSUE]` is a problem backed by evidence, prefixed with a priority from
  `[P0]` to `[P3]`.
- `[IMO]` is an optional improvement the author may decline.
- `[NIT]` is a very minor preference or polish the author may decline.
- `[ASK]` is a question needed to reach a judgment. It does not assert a
  defect.

### Priority

Only `[ISSUE]` takes a priority.

- `P0` blocks release or operation and needs an immediate fix.
- `P1` has serious impact and needs an early fix.
- `P2` is worth fixing at normal priority.
- `P3` has small impact and can wait.

### Blocking

Append `[BLOCKING]` to an `[ISSUE]` or `[ASK]` that must be resolved before
merge. Explain why in the comment body or the table's left cell. Only items
marked `[BLOCKING]` must be resolved before merge. Priority does not decide
blocking, except that `P0` is always `[BLOCKING]`. `[IMO]` and `[NIT]`
never take `[BLOCKING]`.

### First line

```markdown
**[P1][ISSUE][BLOCKING] Specific problem and impact**
**[P2][ISSUE] Specific problem and impact**
**[ASK][BLOCKING] Question that must be answered before merge**
**[ASK] Question needed to reach a judgment**
**[IMO] Specific improvement**
**[NIT] Very minor adjustment**
```

### Body

- Do not put headings such as "Problem", "Reason", or "Fix" in every comment.
- Use a bullet list for multiple conditions and a code example when it shows
  the change better than prose.
- Say each thing once across prose, bullets, and code.
- Use a `suggestion` block only when replacing the commented lines is the whole
  fix. Put a fix that also needs changes outside the range, or an example that
  only shows the direction, in an ordinary code block.

````markdown
**[P2][ISSUE] `retries` is never decremented, so the loop never ends while the API is down**

Callers cannot surface the transport error to users. Could we decrement
the retry counter on each attempt?

```suggestion
  while (retries-- > 0) {
```
````

## Placement and duplicates

- Place each request once, according to what the author needs to edit. For
  code changes, use the smallest relevant diff range. If the cause is outside
  the diff, use a changed line that shows the problem when one exists. A line
  cited as evidence for a description edit belongs in the Summary table.
- When one cause produces the same code problem in several places, comment
  at one representative location and list the others in the body.
- Use the existing discussion for a finding it already covers. If the problem
  still occurs after an attempted fix or after the discussion closes, explain
  what fails in the current revision. Link back if a new thread is needed.
- Keep unrelated problems the PR neither introduces nor worsens out of requests
  to its author. Report them separately to the user when useful. Open an issue
  only at the user's request.

## Choosing labels

- Use `[ISSUE]` for an error, a convention violation, or an unmet requirement
  in the code or PR description. Use `[IMO]` for an optional improvement.
- Use `[ASK]` when a specific question would settle an uncertainty.
  Reserve `[IMO]` for optional improvements to behavior you understand.
- A written-convention violation that meets the finding criteria is an
  `[ISSUE]`, not a `[NIT]`, however small the change.
- Do not invent findings to fill every label, and do not treat `[IMO]` or
  `[NIT]` as license to always post optional suggestions or style comments.
  Review scope and finding criteria come first.
