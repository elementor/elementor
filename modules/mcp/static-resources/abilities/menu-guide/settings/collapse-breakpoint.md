# collapse-breakpoint

The breakpoint at and below which the links collapse behind the toggle.

- Choose a breakpoint the site has active. `desktop` collapses at every width when Widescreen is off, and below Widescreen when it is on. `none` never collapses. Use `desktop` or `widescreen` only when the user asks for them.
- A write of an inactive breakpoint is refused (`prop_value_invalid`); the schema lists only the active choices. A value already stored for a breakpoint the site has since turned off still saves and renders: it collapses at the next smaller active breakpoint. Do not rewrite it unless the user asks, and say so when that applies.
