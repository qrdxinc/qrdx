// Generate on the scenes page: the numbers its server side runs by. Pure and
// client-safe, so the page can quote the description's length and the
// tests read the same values. Allowances a month per plan are in
// lib/plan-allowances.ts (SCENE_GENERATE_PER_MONTH).

/** The description: trimmed, 3 to 200 characters. */
export const SCENE_PROMPT_MIN = 3;
export const SCENE_PROMPT_MAX = 200;
/** The generate request's JSON body is read up to this size. */
export const SCENE_REQUEST_MAX_BYTES = 4 * 1024;

/** One model call gives up after this. */
export const SCENE_MODEL_TIMEOUT_MS = 20_000;
/** A spec with three palettes is about 720 tokens; this stops a runaway answer. */
export const SCENE_MAX_OUTPUT_TOKENS = 1500;
/** The scan check gets at most this, and only what is left of the request's budget. */
export const SCENE_CHECK_BUDGET_MS = 25_000;
/** A check with less than this left isn't started (the request times out). */
export const SCENE_CHECK_MIN_MS = 3000;
/** Everything a request does ends by then; the route allows 60 s. */
export const SCENE_REQUEST_BUDGET_MS = 56_000;

/**
 * A pending try counts (against the allowance and the spend in flight) this
 * long; one older than the route's 60 s crashed and never counts.
 */
export const SCENE_PENDING_COUNTS_MS = 3 * 60 * 1000;

/** Tries a person may make a UTC day, whatever comes of them. */
export const SCENE_DAILY_ATTEMPTS = 10;
/**
 * Tries that reached the model but kept nothing (refused, invalid, not
 * scannable, timed out, failed) a workspace may make a month, as a multiple
 * of its monthly allowance: free to the person, so capped.
 */
export const SCENE_FAILED_ATTEMPTS_FACTOR = 2;

/** The month's spend cap across every workspace when SCENE_GENERATE_MONTHLY_USD isn't set. */
export const SCENE_DEFAULT_MONTHLY_USD = 20;
/**
 * The most one generation can cost, in micro-dollars: two calls at the
 * input and output caps (generate spec, section 3). Each try in flight is
 * reserved at this against the spend cap.
 */
export const SCENE_CEILING_MICROS = 13_000;
/**
 * US dollars per token used only when the gateway doesn't report a call's
 * cost. NOT CHECKED against the gateway's list price for the model (the
 * spec's inferred figures: about US$0.50 per million input tokens and
 * US$3.00 per million output); the gateway's own figure is recorded when it
 * sends one.
 */
export const SCENE_FALLBACK_PRICE = {
  input: 0.5 / 1_000_000,
  output: 3 / 1_000_000,
} as const;

/** The adapter that checks and draws generated scenes (generated_scene.kit). */
export const SCENE_KIT = "organic";

/** Your scenes: one page of the list. */
export const SCENE_LIST_PAGE_SIZE = 24;
/** The public view of a scene: requests a minute per IP. */
export const SCENE_PUBLIC_PER_MINUTE = 120;
