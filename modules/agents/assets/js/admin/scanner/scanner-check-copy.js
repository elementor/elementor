import { __ } from '@wordpress/i18n';

import { normalizeCheckId } from './scanner-constants';

const getCheckCopyMap = () => ( {
	'pricing-info': {
		failingTitle: __( 'Agents can\'t read your product prices', 'elementor' ),
		passingTitle: __( 'Agents can read your product prices', 'elementor' ),
	},
	'guest-checkout': {
		failingTitle: __( 'Guest checkout is turned off', 'elementor' ),
		passingTitle: __( 'Guest checkout is turned on', 'elementor' ),
	},
	'ucp-support': {
		failingTitle: __( 'Universal Commerce Protocol (UCP) is not enabled', 'elementor' ),
		passingTitle: __( 'Universal Commerce Protocol (UCP) is enabled', 'elementor' ),
	},
	'acp-support': {
		failingTitle: __( 'Agentic Commerce Protocol (ACP) is not enabled', 'elementor' ),
		passingTitle: __( 'Agentic Commerce Protocol (ACP) is enabled', 'elementor' ),
	},
	'ap2-support': {
		failingTitle: __( 'Agent Payments Protocol (AP2)', 'elementor' ),
		passingTitle: __( 'Agent Payments Protocol (AP2)', 'elementor' ),
	},
} );

export const getCheckCopy = ( checkId ) => getCheckCopyMap()[ normalizeCheckId( checkId ) ] ?? {};

export const getCheckTitle = ( checkId, label, isPassing ) => {
	const copy = getCheckCopy( checkId );
	const title = isPassing ? copy.passingTitle : copy.failingTitle;

	return title || label;
};
