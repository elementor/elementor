# Cursor AI Configuration

This directory contains AI agent configuration for test generation and code assistance.

## File Structure

### Rules (`/rules/`)
- **`tests-code-style.mdc`** - Technical testing rules and code quality standards
  - Code quality, test reliability, browser/environment rules
  - Applies only to test files (`globs: *test*`)
- **`visual-proof-pr.mdc`** - Not always on. Local agents must **not** write `## Visual proof`
  - CI `visual-proof-author.yml` writes it when the section is missing on opened / ready_for_review
  - Environment is this repo’s `playground-preview` workflow

### Skills (`/skills/`)
- **Visual proof authoring** - CI `visual-proof-author.yml` writes `## Visual proof` sections when missing (opened / ready_for_review). The skill is bundled in the shared `elementor/elementor-editor-github-actions` `visual-proof-author` action, not stored locally. Local agents must not write `## Visual proof` (see `.cursor/rules/visual-proof-pr.mdc`).

### System Prompts (`/system-prompts/`)
Playwright authoring for Core and Pro is the Testing plugin skill `write-elementor-playwright` in `elementor/elementor-cursor-marketplace`.

See `system-prompts/test-gen/README.md`.

## Rule Hierarchy

1. **General code style** (workspace-wide rules) - applies to all files
2. **Technical testing rules** (tests-code-style.mdc) - applies to test files only  
3. Playwright authoring is the Testing plugin skill `write-elementor-playwright`, shared with Pro.

This hierarchy prevents rule duplication and ensures clear separation of concerns.

