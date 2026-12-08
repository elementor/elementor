# collapse-breakpoint

The breakpoint at and below which the links collapse behind the toggle.

- Choose a breakpoint the site has active. `desktop` collapses at every width when Widescreen is off, and below Widescreen when it is on. `none` never collapses. Use `desktop` or `widescreen` only when the user asks for them.
- Saving is never blocked by an inactive breakpoint. A value stored for a breakpoint the site has since turned off still saves; it collapses at the next smaller active breakpoint. Say so to the user when that applies.
