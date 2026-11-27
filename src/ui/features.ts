// Switches for features that stay built and tested but are not offered to learners (PD-045).

export interface Features {
  /**
   * "Vorführung" (ADR-045): the panda builds the program of a guide level by itself. Off since the
   * tester feedback of 2026-11-27: too fast, and at its end children could not see what had
   * happened. Turning it on brings back every way in: the choice at the end of an introduction,
   * the button on the task card and the offer in „Hilfe“ (help).
   */
  guideDemo: boolean
}

/** Mutable only so that component tests can turn a feature on; the app never changes it. */
export const FEATURES: Features = {
  guideDemo: false,
}
