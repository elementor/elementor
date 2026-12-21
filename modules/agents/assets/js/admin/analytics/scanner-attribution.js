import { SOURCE_AGENT_ACCESS, SOURCE_DIRECT, SOURCE_ONBOARDING } from './agent-ready-events';

const AGENT_ACCESS_PAGE_QUERY = 'page=elementor-agent-access';

const CHOOSE_PATH_FLOW_VARIANTS = [ 'choice_after_theme', 'choice_after_connect' ];

const getSource = ( params, referrer ) => {
	if ( SOURCE_ONBOARDING === params.get( 'source' ) ) {
		return SOURCE_ONBOARDING;
	}

	return referrer.includes( AGENT_ACCESS_PAGE_QUERY ) ? SOURCE_AGENT_ACCESS : SOURCE_DIRECT;
};

const getFlowVariant = ( params ) => {
	const flowVariant = params.get( 'flow_variant' );

	return CHOOSE_PATH_FLOW_VARIANTS.includes( flowVariant ) ? flowVariant : null;
};

export const getScannerAttribution = ( {
	search = window.location.search,
	referrer = document.referrer,
} = {} ) => {
	const params = new URLSearchParams( search );

	return {
		source: getSource( params, referrer ?? '' ),
		flowVariant: getFlowVariant( params ),
	};
};
