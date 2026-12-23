import { ArrowUpRightIcon } from '@elementor/icons';
import Button from '@elementor/ui/Button';
import Chip from '@elementor/ui/Chip';
import Stack from '@elementor/ui/Stack';
import { __, sprintf } from '@wordpress/i18n';
import PropTypes from 'prop-types';

import { TARGET_LOCATION_FIX_ROW, TARGET_NAME_RESCAN } from '../../analytics/agent-ready-events';
import { EXPAND_MODULE_QUERY_PARAM, MODULE_AGENT_DISCOVERY } from '../../constants';
import {
	getNewStandardStateLabel,
	NEW_STANDARD_STATE_NOT_APPLICABLE,
	NEW_STANDARD_STATE_PASS,
	POPPY_DISCOVERY_CHECK_ID,
} from '../scanner-new-standards';
import { CreateForMeButton } from './fix-row-actions';
import { useNextScanLabel } from './rescan-control';

const rowActionSx = {
	color: 'text.primary',
	fontWeight: 500,
};

const STATES_WITHOUT_ACTIONS = [ NEW_STANDARD_STATE_PASS, NEW_STANDARD_STATE_NOT_APPLICABLE ];

const getPoppySettingUrl = ( agentAccessUrl ) => {
	const url = new URL( agentAccessUrl, window.location.href );

	url.searchParams.set( EXPAND_MODULE_QUERY_PARAM, MODULE_AGENT_DISCOVERY );

	return url.toString();
};

export const NewStandardBadge = ( { state, isAwaitingRescan = false } ) => (
	<Stack direction="row" alignItems="center" gap={ 0.5 }>
		<Chip size="tiny" shape="rounded" variant="standard" color="info" label={ __( 'New standard', 'elementor' ) } />
		<Chip size="tiny" shape="rounded" variant="outlined" label={ isAwaitingRescan ? __( 'Turned on, waiting for rescan', 'elementor' ) : getNewStandardStateLabel( state ) } />
	</Stack>
);

NewStandardBadge.propTypes = {
	state: PropTypes.string.isRequired,
	isAwaitingRescan: PropTypes.bool,
};

const ExplainButton = ( { check, onExplain } ) => (
	<Button
		variant="text"
		color="inherit"
		size="small"
		aria-label={ sprintf(
			/* Translators: %s: Check title. */
			__( 'Explain with AI: %s', 'elementor' ),
			check.title,
		) }
		onClick={ () => onExplain( check ) }
		sx={ rowActionSx }
	>
		{ __( 'Explain with AI', 'elementor' ) }
	</Button>
);

ExplainButton.propTypes = {
	check: PropTypes.object.isRequired,
	onExplain: PropTypes.func.isRequired,
};

const RescanToConfirmButton = ( { flow } ) => {
	const nextScanLabel = useNextScanLabel( flow.retryAt );
	const isCoolingDown = '' !== nextScanLabel;

	return (
		<Button
			variant="text"
			color="inherit"
			size="small"
			disabled={ flow.isPoppyFixSaving || isCoolingDown }
			onClick={ () => flow.startScan( { targetName: TARGET_NAME_RESCAN, targetLocation: TARGET_LOCATION_FIX_ROW } ) }
			sx={ rowActionSx }
		>
			{ isCoolingDown ? nextScanLabel : __( 'Rescan to confirm', 'elementor' ) }
		</Button>
	);
};

RescanToConfirmButton.propTypes = {
	flow: PropTypes.object.isRequired,
};

const ReviewSettingLink = ( { check, agentAccessUrl } ) => (
	<Button
		variant="text"
		color="inherit"
		size="small"
		href={ getPoppySettingUrl( agentAccessUrl ) }
		aria-label={ sprintf(
			/* Translators: %s: Check title. */
			__( 'Review setting: %s', 'elementor' ),
			check.title,
		) }
		endIcon={ <ArrowUpRightIcon fontSize="tiny" /> }
		sx={ rowActionSx }
	>
		{ __( 'Review setting', 'elementor' ) }
	</Button>
);

ReviewSettingLink.propTypes = {
	check: PropTypes.object.isRequired,
	agentAccessUrl: PropTypes.string.isRequired,
};

const PoppyEnabledActions = ( { check, flow, agentAccessUrl } ) => (
	<Stack direction="row" alignItems="center">
		<Button variant="text" color="secondary" size="small" disabled={ flow.isPoppyFixSaving } onClick={ flow.undoPoppyFix }>
			{ __( 'Undo', 'elementor' ) }
		</Button>
		{ flow.isPoppyTurnedOnSinceScan && ! flow.isPoppyBlocked
			? <RescanToConfirmButton flow={ flow } />
			: <ReviewSettingLink check={ check } agentAccessUrl={ agentAccessUrl } /> }
		<ExplainButton check={ check } onExplain={ flow.fixWithAngie } />
	</Stack>
);

PoppyEnabledActions.propTypes = {
	check: PropTypes.object.isRequired,
	flow: PropTypes.object.isRequired,
	agentAccessUrl: PropTypes.string.isRequired,
};

const PoppyFixActions = ( { check, flow, agentAccessUrl } ) => (
	<Stack direction="row" alignItems="center" gap={ 1 }>
		<ExplainButton check={ check } onExplain={ flow.fixWithAngie } />
		<CreateForMeButton
			check={ check }
			label={ __( 'Fix it', 'elementor' ) }
			isSaving={ flow.isPoppyFixSaving }
			isDisabled={ Boolean( flow.poppyFixDisabledReason ) }
			disabledReason={ flow.poppyFixDisabledReason }
			onSetEnabled={ flow.applyPoppyFix }
		/>
		<Button
			variant="text"
			color="inherit"
			size="small"
			href={ getPoppySettingUrl( agentAccessUrl ) }
			aria-label={ sprintf(
				/* Translators: %s: Check title. */
				__( 'Fix it manually: %s', 'elementor' ),
				check.title,
			) }
			endIcon={ <ArrowUpRightIcon fontSize="tiny" /> }
			sx={ rowActionSx }
		>
			{ __( 'Fix it manually', 'elementor' ) }
		</Button>
	</Stack>
);

PoppyFixActions.propTypes = {
	check: PropTypes.object.isRequired,
	flow: PropTypes.object.isRequired,
	agentAccessUrl: PropTypes.string.isRequired,
};

export const NewStandardActions = ( { check, flow, agentAccessUrl } ) => {
	if ( STATES_WITHOUT_ACTIONS.includes( check.state ) ) {
		return null;
	}

	if ( POPPY_DISCOVERY_CHECK_ID !== check.id ) {
		return <ExplainButton check={ check } onExplain={ flow.fixWithAngie } />;
	}

	if ( flow.isPoppyEnabled ) {
		return <PoppyEnabledActions check={ check } flow={ flow } agentAccessUrl={ agentAccessUrl } />;
	}

	return <PoppyFixActions check={ check } flow={ flow } agentAccessUrl={ agentAccessUrl } />;
};

NewStandardActions.propTypes = {
	check: PropTypes.object.isRequired,
	flow: PropTypes.object.isRequired,
	agentAccessUrl: PropTypes.string.isRequired,
};
