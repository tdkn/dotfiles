import {
  agentModel,
  checkout,
  commitSha,
  finalReviewBrief,
  finalReviewSchema,
  firstReviewBrief,
  loadSettings,
  locateRepository,
  notifyEnd,
  postPendingReview,
  prReference,
  pullRequestSchema,
  readPullRequest,
  removeCheckout,
  reviewSchema,
  settingsSchema,
  skipReason,
  startRequestedReviews,
} from "./lib/cross-review.ts";

const { agent, every, skip, step, stop, subject, Tick, title, workflow } = T3;

// every() takes its interval when this file loads, so a changed interval applies after a restart.
const interval = await Effect.runPromise(loadSettings).then((config) => config?.interval ?? "1 hour", () => "1 hour");

const reviewWorkflow = workflow(
  "cross-review",
  {
    version: 1,
    concurrency: 2,
    payload: Schema.Struct({
      prUrl: Schema.String,
      automatic: Schema.optional(Schema.Boolean),
    }),
    returns: Schema.String,
    onEnd: ({ prUrl }, end) => Effect.andThen(notifyEnd(prUrl, end), removeCheckout(end.id)),
  },
  Effect.fn(function* ({ prUrl, automatic = false }, run) {
    const pr = prReference(prUrl);
    if (!pr) return yield* stop("Provide a github.com pull request URL.");
    yield* subject(pr.url);
    yield* title(`${pr.repository} #${pr.number} cross-review`);

    const config = yield* step("read-settings", { returns: Schema.NullOr(settingsSchema) }, loadSettings);
    if (!config) return yield* skip("The PR review settings file is missing.");
    if (!config.owners.includes(pr.owner)) return yield* skip("The repository owner is outside the configured scope.");

    const snapshot = yield* step("read-pr", { returns: pullRequestSchema }, readPullRequest(pr.url, config.reviewer));
    const reason = skipReason(snapshot, automatic ? config.reviewer : null);
    if (reason) return yield* skip(reason);
    // The project's setup script and the agents run the checked-out code, so a fork's code waits for a person.
    if (automatic && snapshot.isCrossRepository) {
      return yield* stop("The pull request comes from a fork. Check its code, then start a review by hand.");
    }
    if (snapshot.hasPendingReview) {
      return yield* stop("You already have a pending review on this pull request. Submit or delete it, then start a review by hand.");
    }

    const { baseRefOid: base, headRefOid: head, lastReview } = snapshot;
    if (!commitSha.test(base) || !commitSha.test(head)) {
      return yield* stop("Could not determine the base or head SHA.");
    }

    // The agents share one checkout in the repository's own project, so they can read beyond the diff.
    const repository = yield* step("locate-repo", { returns: Schema.String }, locateRepository(pr));
    const worktreePath = yield* step("checkout", { returns: Schema.String },
      checkout(repository, run.id, { base, head, previous: lastReview?.commit }));

    const common = {
      project: repository,
      // T3's agent options accept an existing worktree, though the t3-workflows skill does not list it.
      workspace: { type: "existing_worktree", worktreePath },
      runtimeMode: "auto",
      timeout: "1 hour",
    };

    const first = yield* agent("codex-review", {
      ...common,
      model: agentModel(config.models.codex),
      returns: reviewSchema,
      brief: firstReviewBrief(pr, snapshot, config.reviewer, config.prompts.codex),
    });

    const second = yield* agent("claude-review", {
      ...common,
      model: agentModel(config.models.claude),
      returns: finalReviewSchema,
      brief: finalReviewBrief(pr, snapshot, config.reviewer, config.prompts.claude, first.value.report),
    });

    const reviewUrl = yield* step("post-pending-review", { returns: Schema.String },
      postPendingReview(pr, worktreePath, snapshot, second.value, run.id));
    return `${second.value.report}\n\nPending review: ${reviewUrl}`;
  }),
);

// T3.start() launches the exact version of the handle it receives, so the dispatcher stays beside
// the review. Importing a sibling definition file would register it twice and keep a stale handle.
workflow(
  "cross-review-dispatcher",
  { version: 1, payload: Tick, triggers: [every(interval)], concurrency: 1 },
  Effect.fn(function* ({ scheduledAt }) {
    // The next tick reads the settings and searches again, so a failure ends this run instead of pausing it.
    const settings = yield* step.try("read-settings", { returns: Schema.NullOr(settingsSchema) }, loadSettings);
    if (settings.outcome === "failed") return yield* stop(`Reading the settings failed: ${settings.reason}`);
    const config = settings.value;
    if (!config) return yield* skip("The PR review settings file is missing.");
    const launched = yield* step.try("discover-requests", { returns: Schema.Array(Schema.String) },
      startRequestedReviews(reviewWorkflow, config, scheduledAt));
    if (launched.outcome === "failed") return yield* stop(`Searching GitHub failed: ${launched.reason}`);
    if (launched.value.length === 0) return yield* skip("No new review requests matched.");
    return launched.value;
  }),
);
