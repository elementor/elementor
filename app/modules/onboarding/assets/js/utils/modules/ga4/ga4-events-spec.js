/**
 * Authoritative GA4 onboarding spec constants (source: 2026-12-14 mpv2 events spec).
 *
 * This is the single place that mirrors the spec sheet. UI call sites describe *what happened*
 * (a step was viewed, a named element was clicked) and the tracker composes the GA4 params from
 * here, so the brittle sheet-vocabulary lives in one file rather than scattered across pages.
 */

export const FUNNEL = 'onboarding wizard';

export const GA4_EVENTS = {
	PAGE_VIEW: 'page_view',
	ELEMENT_CLICK: 'element_click',
};

export const EVENT_TYPES = {
	VIEW: 'view',
	UI: 'ui',
	CTA: 'cta',
};

export const SECTIONS = {
	ACCOUNT: 'elementor account',
	CHOOSE_PATH: 'choose path',
	HELLO_THEME: 'hello theme',
	CHOOSE_FEATURES: 'choose features',
	GOOD_TO_GO: 'good to go',
	TOP_BAR: 'top bar',
};

/**
 * Per-step page metadata for page_view events, keyed by the onboarding step number.
 * Choose Path is keyed separately because its step depends on where it appears (1.5 or 2.5).
 */
export const STEP_PAGES = {
	1: { section: SECTIONS.ACCOUNT, step: 1, step_name: 'elementor account', element_name: 'elementor account page', outcome: 'viewing elementor account', page_url_raw: '#onboarding/account' },
	2: { section: SECTIONS.HELLO_THEME, step: 2, step_name: 'hello theme', element_name: 'hello theme page', outcome: 'viewing hello theme', page_url_raw: '#onboarding/hello' },
	3: { section: SECTIONS.CHOOSE_FEATURES, step: 3, step_name: 'choose features', element_name: 'choose features page', outcome: 'viewing choose features', page_url_raw: '#onboarding/chooseFeatures' },
	4: { section: SECTIONS.GOOD_TO_GO, step: 4, step_name: 'good to go', element_name: 'good to go page', outcome: 'viewing good to go', page_url_raw: '#onboarding/goodToGo' },
};

export const CHOOSE_PATH_PAGE = {
	section: SECTIONS.CHOOSE_PATH,
	step_name: 'choose path',
	element_name: 'choose path page',
	outcome: 'viewing choose path',
	page_url_raw: '#onboarding/choosePath',
};

/**
 * Feature-checkbox (R11) level_1 values, lowercase, verbatim from the spec.
 * Keyed by the feature identifier used in the Choose Features page state.
 */
export const FEATURE_LEVEL_1 = {
	theme_builder: 'templates & theme builder',
	woocommerce: 'woocommerce builder',
	forms: 'lead collection & form builder',
	dynamic_content: 'dynamic content',
	popups: 'popup builder',
	custom_code: 'custom code & css',
	motion_effects: 'motion effects & animations',
	collaboration: 'notes & collaboration',
};
