import Button from '@elementor/ui/Button';
import Chip from '@elementor/ui/Chip';
import Stack from '@elementor/ui/Stack';
import { __, sprintf } from '@wordpress/i18n';
import PropTypes from 'prop-types';

import { TARGET_LOCATION_NEW_STANDARDS_ROW, TARGET_NAME_RESCAN } from '../../analytics/agent-ready-events';
import {
	getNewStandardStateLabel,
	POPPY_DISCOVERY_CHECK_ID,
	STATES_WITHOUT_ACTIONS,
} from '../scanner-new-standards';
import { CreateForMeButton } from './fix-row-actions';
import { useNextScanLabel } from './rescan-control';

const rowActionSx = {
	color: 'text.primary',
	fontWeight: 500,
};

export const NewStandardBadge = ( { state, isAwaitingRescan = false } ) => (
	<Chip size="tiny" shape="rounded" variant="outlined" label={ isAwaitingRescan ? __( 'Turned on, waiting for rescan', 'elementor' ) : getNewStandardStateLabel( state ) } />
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

const RescanButton = ( { flow } ) => {
	const nextScanLabel = useNextScanLabel( flow.retryAt );
	const isCoolingDown = '' !== nextScanLabel;
	const isAwaitingConfirmation = flow.isPoppyTurnedOnSinceScan && ! flow.isPoppyBlocked;
	const label = isAwaitingConfirmation ? __( 'Rescan to confirm', 'elementor' ) : __( 'Rescan', 'elementor' );

	return (
		<Button
			variant="text"
			color="inherit"
			size="small"
			disabled={ flow.isPoppyFixSaving || isCoolingDown }
			onClick={ () => flow.startScan( { targetName: TARGET_NAME_RESCAN, targetLocation: TARGET_LOCATION_NEW_STANDARDS_ROW } ) }
			sx={ rowActionSx }
		>
			{ isCoolingDown ? nextScanLabel : label }
		</Button>
	);
};

RescanButton.propTypes = {
	flow: PropTypes.object.isRequired,
};

const PoppyEnabledActions = ( { flow } ) => (
	<Stack direction="row" alignItems="center" gap={ 1 }>
		<Button variant="text" color="secondary" size="small" disabled={ flow.isPoppyFixSaving } onClick={ flow.undoPoppyFix }>
			{ __( 'Undo', 'elementor' ) }
		</Button>
		<RescanButton flow={ flow } />
	</Stack>
);

PoppyEnabledActions.propTypes = {
	flow: PropTypes.object.isRequired,
};

export const NewStandardActions = ( { check, flow } ) => {
	if ( STATES_WITHOUT_ACTIONS.includes( check.state ) ) {
		return null;
	}

	if ( POPPY_DISCOVERY_CHECK_ID !== check.id ) {
		return <ExplainButton check={ check } onExplain={ flow.fixWithAngie } />;
	}

	if ( flow.isPoppyEnabled ) {
		return <PoppyEnabledActions flow={ flow } />;
	}

	return (
		<CreateForMeButton
			check={ check }
			isSaving={ flow.isPoppyFixSaving }
			isDisabled={ Boolean( flow.poppyFixDisabledReason ) }
			disabledReason={ flow.poppyFixDisabledReason }
			onSetEnabled={ flow.applyPoppyFix }
		/>
	);
};

NewStandardActions.propTypes = {
	check: PropTypes.object.isRequired,
	flow: PropTypes.object.isRequired,
};
