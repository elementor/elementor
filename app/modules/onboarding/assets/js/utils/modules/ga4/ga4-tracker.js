/**
 * High-level GA4 onboarding tracker: turns UI intentions ("step viewed", "element clicked") into
 * spec-correct GA4 params and hands them to the transport. Safe to call unconditionally - it
 * no-ops when GA4 is not enabled.
 */

import { getFlowVariant } from '../../flow-config.js';
import { getNextStep, getPrevStep } from '../../flow.js';
import {
	CHOOSE_PATH_PAGE,
	CHOOSE_PATH_STEP_BY_VARIANT,
	EVENT_TYPES,
	FLOW_VARIANT_SPEC,
	GA4_EVENTS,
	PAGE_STEP_META,
	SECTION_BY_PAGE_ID,
	STEP_PAGES,
} from './ga4-events-spec.js';
import { isGa4Enabled, sendEvent } from './ga4-client.js';

const PAGE_VIEW_SENT_KEY = 'elementor_onboarding_ga4_pageviews';

/*
 * Canonical page_location for a step: the stable app URL (origin + path + query, hash stripped)
 * plus the step's own route. Built from the spec's page_url_raw rather than window.location.href,
 * because the hash lags or leads the step being tracked when navigation is mid-flight, which would
 * otherwise tag a view with the wrong (or next) step's URL.
 */
function buildPageLocation( pageUrlRaw ) {
	try {
		const { origin, pathname, search } = window.location;
		const base = `${ origin }${ pathname }${ search }`;

		return pageUrlRaw ? `${ base }${ pageUrlRaw }` : base;
	} catch ( error ) {
		return pageUrlRaw || '';
	}
}

/*
 * One page_view per step per onboarding session. The step pages mount inside effects that re-fire
 * on unrelated state changes, so without this guard a single visit emits several page_views and
 * inflates the funnel. Returns true (and records it) the first time a step key is seen.
 */
function markPageViewOnce( stepKey ) {
	try {
		const raw = sessionStorage.getItem( PAGE_VIEW_SENT_KEY );
		const seen = raw ? JSON.parse( raw ) : [];

		if ( ! Array.isArray( seen ) ) {
			return true;
		}

		if ( seen.includes( stepKey ) ) {
			return false;
		}

		seen.push( stepKey );
		sessionStorage.setItem( PAGE_VIEW_SENT_KEY, JSON.stringify( seen ) );

		return true;
	} catch ( error ) {
		// Storage unavailable: fall through and send, rather than drop a real view.
		return true;
	}
}

/*
 * Resolves the step, step_name and flow_variant for a given onboarding page id, using the live
 * flow variant. Choose Path resolves to 1.5 or 2.5 depending on where it sits in the flow.
 */
export function resolveStepContext( pageId ) {
	const variant = getFlowVariant();
	const meta = PAGE_STEP_META[ pageId ] || {};
	const step = 'choosePath' === pageId ? CHOOSE_PATH_STEP_BY_VARIANT[ variant ] : meta.step;

	return {
		step,
		step_name: meta.step_name,
		flow_variant: FLOW_VARIANT_SPEC[ variant ] || FLOW_VARIANT_SPEC.existing,
	};
}

/*
 * Page_view for a numbered onboarding step (1 account, 2 hello theme, 3 choose features,
 * 4 good to go).
 */
export function trackPageView( step ) {
	if ( ! isGa4Enabled() ) {
		return false;
	}

	const page = STEP_PAGES[ step ];

	if ( ! page ) {
		return false;
	}

	if ( ! markPageViewOnce( `step:${ page.step }` ) ) {
		return false;
	}

	return sendEvent( GA4_EVENTS.PAGE_VIEW, {
		type: EVENT_TYPES.VIEW,
		section: page.section,
		element_name: page.element_name,
		outcome: page.outcome,
		step: page.step,
		step_name: page.step_name,
		page_location: buildPageLocation( page.page_url_raw ),
		page_url_raw: page.page_url_raw,
	} );
}

/*
 * Page_view for the Choose Path screen. It appears after connect (step 1.5) or after the Hello
 * Theme step (step 2.5); both the step and flow_variant are derived from the live flow variant.
 */
export function trackChoosePathView() {
	if ( ! isGa4Enabled() ) {
		return false;
	}

	const variant = getFlowVariant();
	const step = CHOOSE_PATH_STEP_BY_VARIANT[ variant ];

	if ( ! step ) {
		return false;
	}

	if ( ! markPageViewOnce( `choosePath:${ step }` ) ) {
		return false;
	}

	return sendEvent( GA4_EVENTS.PAGE_VIEW, {
		type: EVENT_TYPES.VIEW,
		section: CHOOSE_PATH_PAGE.section,
		element_name: CHOOSE_PATH_PAGE.element_name,
		outcome: CHOOSE_PATH_PAGE.outcome,
		step,
		step_name: CHOOSE_PATH_PAGE.step_name,
		flow_variant: FLOW_VARIANT_SPEC[ variant ],
		page_location: buildPageLocation( CHOOSE_PATH_PAGE.page_url_raw ),
		page_url_raw: CHOOSE_PATH_PAGE.page_url_raw,
	} );
}

/*
 * Element_click for a named onboarding control on a given page. The caller supplies the spec
 * params it knows (element_name, outcome, english_text, level_1, …); step, step_name and the
 * default section come from the page id, and flow_variant is added when includeFlowVariant is set.
 */
export function trackClick( pageId, descriptor = {} ) {
	if ( ! isGa4Enabled() ) {
		return false;
	}

	const context = resolveStepContext( pageId );

	const params = {
		type: descriptor.type || EVENT_TYPES.UI,
		section: descriptor.section || SECTION_BY_PAGE_ID[ pageId ],
		element_name: descriptor.element_name,
		outcome: descriptor.outcome,
		step: context.step,
		step_name: context.step_name,
	};

	if ( descriptor.english_text ) {
		params.english_text = descriptor.english_text;
	}

	if ( descriptor.level_1 ) {
		params.level_1 = descriptor.level_1;
	}

	if ( descriptor.additional_description ) {
		params.additional_description = descriptor.additional_description;
	}

	if ( descriptor.includeFlowVariant ) {
		params.flow_variant = context.flow_variant;
	}

	return sendEvent( GA4_EVENTS.ELEMENT_CLICK, params );
}

/*
 * Outcome "skip to …": the section of the step the user skips to, or "dashboard" on the last step.
 */
export function skipOutcome( pageId, state ) {
	const next = getNextStep( pageId, state );

	return `skip to ${ SECTION_BY_PAGE_ID[ next ] || 'dashboard' }`;
}

/*
 * Outcome "back to …": the section of the step the user returns to, or null when there is none.
 */
export function backOutcome( pageId, state ) {
	const prev = getPrevStep( pageId, state );

	return prev ? `back to ${ SECTION_BY_PAGE_ID[ prev ] }` : null;
}

/*
 * Outcome "continue to …" for the Choose Path "Continue setup" card: the next step's section.
 */
export function continueSetupOutcome( state ) {
	const next = getNextStep( 'choosePath', state );

	return `continue to ${ SECTION_BY_PAGE_ID[ next ] || 'hello theme' }`;
}

const Ga4Tracker = {
	resolveStepContext,
	trackPageView,
	trackChoosePathView,
	trackClick,
	skipOutcome,
	backOutcome,
	continueSetupOutcome,
};

export default Ga4Tracker;
