import Button from '@elementor/ui/Button';
import Chip from '@elementor/ui/Chip';
import Stack from '@elementor/ui/Stack';
import { __ } from '@wordpress/i18n';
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

export const NewStandardBadge = ( { state, isAwaitingRescan = false } ) => {
	const stateLabel = isAwaitingRescan ? __( 'Turned on, waiting for rescan', 'elementor' ) : getNewStandardStateLabel( state );

	return (
		<Stack direction="row" alignItems="center" gap={ 0.5 }>
			<Chip size="tiny" shape="rounded" variant="standard" color="info" label={ __( 'New standard', 'elementor' ) } />
			{ stateLabel && <Chip size="tiny" shape="rounded" variant="outlined" label={ stateLabel } /> }
		</Stack>
	);
};

NewStandardBadge.propTypes = {
	state: PropTypes.string.isRequired,
	isAwaitingRescan: PropTypes.bool,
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
		{ flow.isPoppyTurnedOnSinceScan && (
			<Button variant="text" color="secondary" size="small" disabled={ flow.isPoppyFixSaving || flow.isDiscoverySaving } onClick={ flow.undoPoppyFix }>
				{ __( 'Undo', 'elementor' ) }
			</Button>
		) }
		<RescanButton flow={ flow } />
	</Stack>
);

PoppyEnabledActions.propTypes = {
	flow: PropTypes.object.isRequired,
};

export const NewStandardActions = ( { check, flow } ) => {
	if ( POPPY_DISCOVERY_CHECK_ID !== check.id || STATES_WITHOUT_ACTIONS.includes( check.state ) ) {
		return null;
	}

	if ( flow.isPoppyEnabled ) {
		return <PoppyEnabledActions flow={ flow } />;
	}

	return (
		<CreateForMeButton
			check={ check }
			isSaving={ flow.isPoppyFixSaving || flow.isDiscoverySaving }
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
