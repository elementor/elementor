import { useEffect, useRef, useState } from 'react';
import { __ } from '@wordpress/i18n';

import { FEATURE_POPPY } from '../analytics/agent-ready-events';
import { trackFeatureToggled, trackPoppyFixClicked } from '../analytics/track-agent-ready-event';
import { fetchPoppyStatus, saveAgentReadySettings } from '../api';
import {
	AGENT_DISCOVERY_SETTINGS_KEY,
	POPPY_SETTINGS_KEY,
	POPPY_STATE_ERROR,
	POPPY_STATE_NOT_APPLICABLE,
} from '../constants';
import { getCheckFailedStatus } from '../hooks/get-check-failed-status';
import { getSaveErrorMessage } from '../hooks/get-save-error-message';

const NOT_ACTIVATED_REASON = __( 'Activate Agent Ready to turn this on.', 'elementor' );

const DISCOVERY_OFF_REASON = __( 'Turn on Agent discovery to publish this file.', 'elementor' );

const BLOCKING_POPPY_STATES = [ POPPY_STATE_ERROR, POPPY_STATE_NOT_APPLICABLE ];

const isBlockingStatus = ( status ) => BLOCKING_POPPY_STATES.includes( status?.state );

const loadPoppyStatus = () => fetchPoppyStatus()
	.then( ( result ) => ( { status: result?.status ?? null, hasCheckFailed: false } ) )
	.catch( () => ( { status: null, hasCheckFailed: true } ) );

const savePoppyEnabled = ( isEnabled ) => saveAgentReadySettings( {
	[ AGENT_DISCOVERY_SETTINGS_KEY ]: { [ POPPY_SETTINGS_KEY ]: isEnabled },
} );

const getDisabledReason = ( isActivated, isDiscoveryEnabled ) => {
	if ( ! isActivated ) {
		return NOT_ACTIVATED_REASON;
	}

	return isDiscoveryEnabled ? null : DISCOVERY_OFF_REASON;
};

export const usePoppyFix = ( { initialEnabled, isActivated, isDiscoveryEnabled, hasPoppyRow, scanRanAt, canRescan, rescan } ) => {
	const [ isStoredEnabled, setIsStoredEnabled ] = useState( initialEnabled );
	const [ isTurnedOnSinceScan, setIsTurnedOnSinceScan ] = useState( false );
	const [ isSaving, setIsSaving ] = useState( false );
	const [ saveError, setSaveError ] = useState( '' );
	const [ status, setStatus ] = useState( null );
	const [ hasCheckFailed, setHasCheckFailed ] = useState( false );
	const isMountedRef = useRef( true );
	const latestRef = useRef( {} );
	const loadedStatusScanRef = useRef( null );
	const isEnabled = isStoredEnabled && isDiscoveryEnabled;
	const shouldCheckStatus = isEnabled && hasPoppyRow;

	latestRef.current = { canRescan, rescan, scanRanAt, shouldCheckStatus, canCheckStatus: isDiscoveryEnabled && hasPoppyRow };

	useEffect( () => {
		isMountedRef.current = true;

		return () => {
			isMountedRef.current = false;
		};
	}, [] );

	useEffect( () => {
		setIsTurnedOnSinceScan( false );
		setSaveError( '' );
	}, [ scanRanAt ] );

	useEffect( () => {
		if ( ! shouldCheckStatus ) {
			return;
		}

		const loadedStatus = loadedStatusScanRef.current;
		const isStatusJustLoaded = null !== loadedStatus && loadedStatus.scanRanAt === scanRanAt;

		loadedStatusScanRef.current = null;

		if ( isStatusJustLoaded ) {
			return;
		}

		let cancelled = false;

		loadPoppyStatus().then( ( result ) => {
			if ( ! cancelled ) {
				setStatus( result.status );
				setHasCheckFailed( result.hasCheckFailed );
			}
		} );

		return () => {
			cancelled = true;
		};
	}, [ shouldCheckStatus, scanRanAt ] );

	const applyFix = async () => {
		trackPoppyFixClicked();
		setSaveError( '' );
		setIsSaving( true );

		try {
			await savePoppyEnabled( true );
		} catch ( error ) {
			if ( isMountedRef.current ) {
				setSaveError( getSaveErrorMessage( error ) );
				setIsSaving( false );
			}
			return;
		}

		trackFeatureToggled( { featureName: FEATURE_POPPY, isEnabled: true, hasConflict: false } );

		const { status: nextStatus, hasCheckFailed: nextHasCheckFailed } = await loadPoppyStatus();

		if ( ! isMountedRef.current ) {
			return;
		}

		const { shouldCheckStatus: wasCheckingStatus, canCheckStatus } = latestRef.current;

		loadedStatusScanRef.current = ! wasCheckingStatus && canCheckStatus ? { scanRanAt: latestRef.current.scanRanAt } : null;

		setIsStoredEnabled( true );
		setIsTurnedOnSinceScan( true );
		setStatus( nextStatus );
		setHasCheckFailed( nextHasCheckFailed );
		setIsSaving( false );

		if ( ! isBlockingStatus( nextStatus ) && latestRef.current.canRescan ) {
			latestRef.current.rescan();
		}
	};

	const undoFix = async () => {
		setSaveError( '' );
		setIsSaving( true );

		try {
			await savePoppyEnabled( false );
		} catch ( error ) {
			if ( isMountedRef.current ) {
				setSaveError( getSaveErrorMessage( error ) );
				setIsSaving( false );
			}
			return;
		}

		trackFeatureToggled( { featureName: FEATURE_POPPY, isEnabled: false, hasConflict: false } );

		loadedStatusScanRef.current = null;

		if ( isMountedRef.current ) {
			setIsStoredEnabled( false );
			setIsTurnedOnSinceScan( false );
			setStatus( null );
			setHasCheckFailed( false );
			setIsSaving( false );
		}
	};

	const isBlocked = isEnabled && isBlockingStatus( status );
	const isCheckFailed = isEnabled && ! isBlocked && hasCheckFailed;

	const getFixMessage = () => {
		if ( isBlocked ) {
			return status.message;
		}

		return isCheckFailed ? getCheckFailedStatus().message : '';
	};

	return {
		isPoppyEnabled: isEnabled,
		isPoppyFixSaving: isSaving,
		isPoppyTurnedOnSinceScan: isTurnedOnSinceScan,
		isPoppyBlocked: isBlocked,
		isPoppyAwaitingRescan: isTurnedOnSinceScan && isEnabled && ! isBlocked && ! isCheckFailed,
		poppyFixDisabledReason: getDisabledReason( isActivated, isDiscoveryEnabled ),
		poppyFixError: saveError,
		poppyFixMessage: getFixMessage(),
		applyPoppyFix: applyFix,
		undoPoppyFix: undoFix,
	};
};
