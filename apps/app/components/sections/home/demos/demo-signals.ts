// How a feature demo tells the ornament beside it that its state changed,
// so the ornament replays (spec 6.3): one EventTarget per feature, shared
// by the demo (demos/*) and the ornament host (feature-ornament.tsx), both
// client modules. Nothing here runs on the server.

export type FeatureName =
  | "dynamic"
  | "scan-score"
  | "print-size"
  | "analytics"
  | "bulk"
  | "hosted-page"
  | "api";

const targets = new Map<FeatureName, EventTarget>();

/** The feature's channel; the ornament listens for "replay" on it. */
export function featureChannel(name: FeatureName): EventTarget {
  let target = targets.get(name);
  if (!target) {
    target = new EventTarget();
    targets.set(name, target);
  }
  return target;
}

/** A demo calls this when its loop moves to a new state. */
export function signalFeature(name: FeatureName): void {
  targets.get(name)?.dispatchEvent(new Event("replay"));
}
