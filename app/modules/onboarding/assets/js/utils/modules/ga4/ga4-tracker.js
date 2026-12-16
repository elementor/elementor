/**
 * High-level GA4 onboarding tracker: turns UI intentions ("step viewed", "element clicked") into
 * spec-correct GA4 params and hands them to the transport. Safe to call unconditionally - it
 * no-ops when GA4 is not enabled.
 */

import {
	CHOOSE_PATH_PAGE,
	EVENT_TYPES,
	GA4_EVENTS,
	STEP_PAGES,
} from './ga4-events-spec.js';
import { isGa4Enabled, sendEvent } from './ga4-client.js';

function getPageLocation() {
	try {
		return window.location.href;
	} catch ( error ) {
		return '';
	}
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

	return sendEvent( GA4_EVENTS.PAGE_VIEW, {
		type: EVENT_TYPES.VIEW,
		section: page.section,
		element_name: page.element_name,
		outcome: page.outcome,
		step: page.step,
		step_name: page.step_name,
		page_location: getPageLocation(),
		page_url_raw: page.page_url_raw,
	} );
}

/*
 * Page_view for the Choose Path screen. It appears either after connect (step 1.5) or after the
 * Hello Theme step (step 2.5); the caller passes the matching step and flow_variant.
 */
export function trackChoosePathView( { step, flowVariant } = {} ) {
	if ( ! isGa4Enabled() ) {
		return false;
	}

	const params = {
		type: EVENT_TYPES.VIEW,
		section: CHOOSE_PATH_PAGE.section,
		element_name: CHOOSE_PATH_PAGE.element_name,
		outcome: CHOOSE_PATH_PAGE.outcome,
		step,
		step_name: CHOOSE_PATH_PAGE.step_name,
		page_location: getPageLocation(),
		page_url_raw: CHOOSE_PATH_PAGE.page_url_raw,
	};

	if ( flowVariant ) {
		params.flow_variant = flowVariant;
	}

	return sendEvent( GA4_EVENTS.PAGE_VIEW, params );
}

/*
 * Element_click for a named onboarding control. The caller supplies the spec params it knows
 * (section, element_name, outcome, english_text, step, step_name, level_1, …); type defaults to
 * 'ui' and can be overridden for CTAs.
 */
export function trackElementClick( { type = EVENT_TYPES.UI, ...params } = {} ) {
	if ( ! isGa4Enabled() ) {
		return false;
	}

	return sendEvent( GA4_EVENTS.ELEMENT_CLICK, { type, ...params } );
}

const Ga4Tracker = {
	trackPageView,
	trackChoosePathView,
	trackElementClick,
};

export default Ga4Tracker;
