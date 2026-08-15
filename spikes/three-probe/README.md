# `@opentui/three` 0.5.3 feasibility

Tested 2026-08-15 in kitty 0.48.2 on an NVIDIA GeForce RTX 3070 with Bun 1.3.14. The probe installed `@opentui/core@0.5.3` and `@opentui/three@0.5.3`; it used the package-root `THREE` re-export, whose transitive `three` version is 0.177.0. No separate `three` dependency was added. The exact probe type-checked with `tsc --noEmit`.

The Kitty child exited 0 after reaching the probe's 150-frame callback condition. A timed run took 6.20 seconds wall clock, approximately 24 callbacks per second including WebGPU startup, against a 30 fps target. No error text was captured. However, the held Kitty window had already returned to its shell when sampled, so there is no preserved visual evidence that the lit rotating cube reached the terminal. The exit status alone cannot prove that: `ThreeRenderable` catches WebGPU initialization failures internally while the independent frame callback continues.

**Recommendation: viable with caveats.** The pinned API installs, type-checks, and completes its callback lifecycle on this Bun/Kitty/RTX 3070 setup, so `@opentui/three` remains a plausible future lighting-field source. Before adopting it, require one foreground human-observed Kitty run that confirms the cube renders and rotates; this spike does not justify adding it to v1.
