import {
	FLOW_VARIANT_CHOICE_AFTER_CONNECT,
	FLOW_VARIANT_CHOICE_AFTER_THEME,
	FLOW_VARIANT_EXISTING,
	getFlowVariant,
	isMcpAvailable,
	shouldShowAgentReady,
} from './flow-config';

export const STEP_CHOOSE_PATH = 'choosePath';

const FLOW_STEPS = {
	[ FLOW_VARIANT_EXISTING ]: [ 'account', 'hello', 'chooseFeatures', 'goodToGo' ],
	[ FLOW_VARIANT_CHOICE_AFTER_THEME ]: [ 'account', 'hello', STEP_CHOOSE_PATH, 'chooseFeatures', 'goodToGo' ],
	[ FLOW_VARIANT_CHOICE_AFTER_CONNECT ]: [ 'account', STEP_CHOOSE_PATH, 'hello', 'chooseFeatures', 'goodToGo' ],
};

export function getFlowSteps( variant = getFlowVariant() ) {
	return [ ...( FLOW_STEPS[ variant ] ?? FLOW_STEPS[ FLOW_VARIANT_EXISTING ] ) ];
}

export function isChoosePathFlow( variant = getFlowVariant() ) {
	return FLOW_VARIANT_CHOICE_AFTER_THEME === variant || FLOW_VARIANT_CHOICE_AFTER_CONNECT === variant;
}

export function hasChoosePathOptions() {
	return isMcpAvailable() || shouldShowAgentReady();
}

export function isChoosePathBypassedBetween( fromPageId, toPageId, variant = getFlowVariant() ) {
	if ( ! isChoosePathFlow( variant ) || hasChoosePathOptions() ) {
		return false;
	}

	const steps = getFlowSteps( variant ),
		fromIndex = steps.indexOf( fromPageId ),
		toIndex = null === toPageId || undefined === toPageId ? steps.length : steps.indexOf( toPageId );

	if ( -1 === fromIndex || -1 === toIndex ) {
		return false;
	}

	const choosePathIndex = steps.indexOf( STEP_CHOOSE_PATH );

	return choosePathIndex > fromIndex && choosePathIndex < toIndex;
}

function isStepBypassed( step, state ) {
	if ( 'hello' === step ) {
		return !! state.isHelloThemeActivated;
	}

	if ( STEP_CHOOSE_PATH === step ) {
		return ! hasChoosePathOptions();
	}

	return false;
}

export function getNextStep( pageId, state, variant = getFlowVariant() ) {
	const steps = getFlowSteps( variant ),
		index = steps.indexOf( pageId );

	if ( -1 === index ) {
		return null;
	}

	const remaining = steps.slice( index + 1 ).filter( ( step ) => ! isStepBypassed( step, state ) );

	return remaining[ 0 ] ?? null;
}

function wasStepSeen( step, state ) {
	if ( 'hello' === step ) {
		// Seen if it was not auto-skipped, or the user installed it during this session.
		return ! state.isHelloThemeActivated || !! state.helloInstalledInSession;
	}

	if ( STEP_CHOOSE_PATH === step ) {
		// A bypassed Choose Path was never shown, so it is never a Back destination.
		return hasChoosePathOptions();
	}

	return true;
}

export function getPrevStep( pageId, state, variant = getFlowVariant() ) {
	if ( FLOW_VARIANT_EXISTING === variant || 'account' === pageId ) {
		return null;
	}

	const steps = getFlowSteps( variant ),
		index = steps.indexOf( pageId );

	if ( index <= 0 ) {
		return null;
	}

	const preceding = steps.slice( 0, index ).filter( ( step ) => wasStepSeen( step, state ) );

	return preceding[ preceding.length - 1 ] ?? null;
}
