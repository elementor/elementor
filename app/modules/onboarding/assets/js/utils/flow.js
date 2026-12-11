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
