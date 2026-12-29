import { __ } from '@wordpress/i18n';

import {
	CHECK_STATUS_FAIL,
	CHECK_STATUS_NEUTRAL,
	CHECK_STATUS_NOT_APPLICABLE,
	CHECK_STATUS_PARTIAL,
	CHECK_STATUS_PASS,
	normalizeCheckId,
	normalizeCheckStatus,
	STAGE_ACT,
	STAGE_IDENTIFY,
	STAGE_REACH,
} from './scanner-constants';

export const POPPY_DISCOVERY_CHECK_ID = 'pap-discovery';

export const NEW_STANDARD_STATE_PASS = 'pass';
export const NEW_STANDARD_STATE_PARTIAL = 'partial';
export const NEW_STANDARD_STATE_NOT_SET_UP = 'not-set-up';
export const NEW_STANDARD_STATE_NOT_APPLICABLE = 'na';
export const NEW_STANDARD_STATE_UNVERIFIED = 'unverified';

export const STATES_WITHOUT_ACTIONS = [ NEW_STANDARD_STATE_PASS, NEW_STANDARD_STATE_NOT_APPLICABLE ];

// Placement is fixed here, so it doesn't depend on the `task` or `layer` in the scan response.
const NEW_STANDARD_STAGES = {
	[ POPPY_DISCOVERY_CHECK_ID ]: STAGE_REACH,
	'pap-interfaces': STAGE_IDENTIFY,
	'pap-cross-protocol': STAGE_IDENTIFY,
	'pap-issuer-binding': STAGE_ACT,
	'pap-auth-config': STAGE_ACT,
	'pap-endpoint-enforcement': STAGE_ACT,
};

const NEW_STANDARD_STATES = [
	NEW_STANDARD_STATE_PASS,
	NEW_STANDARD_STATE_PARTIAL,
	NEW_STANDARD_STATE_NOT_SET_UP,
	NEW_STANDARD_STATE_NOT_APPLICABLE,
	NEW_STANDARD_STATE_UNVERIFIED,
];

const STATE_DOT_STATUSES = {
	[ NEW_STANDARD_STATE_PASS ]: CHECK_STATUS_PASS,
	[ NEW_STANDARD_STATE_PARTIAL ]: CHECK_STATUS_PARTIAL,
	[ NEW_STANDARD_STATE_NOT_SET_UP ]: CHECK_STATUS_NEUTRAL,
	[ NEW_STANDARD_STATE_NOT_APPLICABLE ]: CHECK_STATUS_NEUTRAL,
	[ NEW_STANDARD_STATE_UNVERIFIED ]: CHECK_STATUS_NEUTRAL,
};

const NOT_SET_UP_MESSAGE = /^\s*not set up\b/i;

const isDiscoveryNotSetUp = ( check ) => (
	POPPY_DISCOVERY_CHECK_ID === normalizeCheckId( check.id ) && NOT_SET_UP_MESSAGE.test( check.message ?? '' )
);

const getStateFromStatus = ( check ) => {
	switch ( normalizeCheckStatus( check.status ) ) {
		case CHECK_STATUS_PASS:
			return NEW_STANDARD_STATE_PASS;
		case CHECK_STATUS_PARTIAL:
		case CHECK_STATUS_FAIL:
			return NEW_STANDARD_STATE_PARTIAL;
		case CHECK_STATUS_NOT_APPLICABLE:
			return NEW_STANDARD_STATE_NOT_APPLICABLE;
		case CHECK_STATUS_NEUTRAL:
			return isDiscoveryNotSetUp( check ) ? NEW_STANDARD_STATE_NOT_SET_UP : NEW_STANDARD_STATE_UNVERIFIED;
		default:
			return NEW_STANDARD_STATE_UNVERIFIED;
	}
};

export const isNewStandardCheck = ( check ) => Object.prototype.hasOwnProperty.call( NEW_STANDARD_STAGES, normalizeCheckId( check?.id ) );

export const getNewStandardStage = ( checkId ) => NEW_STANDARD_STAGES[ normalizeCheckId( checkId ) ];

export const getNewStandardState = ( check ) => (
	NEW_STANDARD_STATES.includes( check.state ) ? check.state : getStateFromStatus( check )
);

export const getNewStandardDotStatus = ( state ) => STATE_DOT_STATUSES[ state ];

export const getNewStandardStateLabel = ( state ) => ( {
	[ NEW_STANDARD_STATE_PARTIAL ]: __( 'Partial', 'elementor' ),
	[ NEW_STANDARD_STATE_NOT_SET_UP ]: __( 'Not set up', 'elementor' ),
	[ NEW_STANDARD_STATE_NOT_APPLICABLE ]: __( 'Not applicable', 'elementor' ),
	[ NEW_STANDARD_STATE_UNVERIFIED ]: __( 'Couldn’t verify', 'elementor' ),
}[ state ] );

export const getExplainPrompt = ( { title, evidence, whatItMeans } ) => [
	`Explain the "${ title }" finding from this site's Agent Ready scan in plain language.`,
	evidence && `What the scan found: ${ evidence }`,
	whatItMeans && `What it means: ${ whatItMeans }`,
	'Only explain it. Do not generate a poppy.json file and do not change any settings.',
].filter( Boolean ).join( '\n' );

export const getNotApplicableReason = () => __( 'This check does not apply to your site.', 'elementor' );

const POPPY_DISCOVERY_COPY = {
	title: __( 'Personal agent file (Poppy)', 'elementor' ),
	whatItMeans: __( 'AI assistants that support Poppy look for a file at /.well-known/poppy.json. Without it, they treat your site like any other page they have to click through.', 'elementor' ),
	howToFix: __( 'Turn on Personal agent access in Agent Ready settings. If you already publish your own poppy.json, we keep it.', 'elementor' ),
};

export const getNewStandardCopyOverride = ( checkId ) => (
	POPPY_DISCOVERY_CHECK_ID === normalizeCheckId( checkId ) ? POPPY_DISCOVERY_COPY : null
);
