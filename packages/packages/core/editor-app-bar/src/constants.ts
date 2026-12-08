// Below this width the app bar stops shrinking and scrolls horizontally instead, since the
// center section (document title, breakpoints switcher) can't shrink further without becoming
// unusable.
export const MIN_APP_BAR_WIDTH = 800;

export type MaxToolbarActions = {
	tools: number;
	utilities: number;
};

export const DEFAULT_MAX_TOOLBAR_ACTIONS: MaxToolbarActions = {
	tools: 6,
	utilities: 5,
};

// Logo size in px when the logo is aligned with the sidebar rail.
export const SIDEBAR_LOGO_SIZE = 28;

// Test id of the decorative chevron next to the logo (it has no role or accessible name).
export const LOGO_CHEVRON_TEST_ID = 'elementor-logo-chevron';
