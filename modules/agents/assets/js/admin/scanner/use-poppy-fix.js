import { useCallback, useEffect, useRef, useState } from 'react';
import { __ } from '@wordpress/i18n';

import { FEATURE_POPPY } from '../analytics/agent-ready-events';
import { trackFeatureToggled, trackPoppyFixClicked } from '../analytics/track-agent-ready-event';
import { fetchPoppyStatus, saveAgentReadySettings } from '../api';
import {
	AGENT_DISCOVERY_SETTINGS_KEY,
	POPPY_SETTINGS_KEY,
	POPPY_STATE_ERROR,
	POPPY_STATE_NOT_APPLICABLE,
	POPPY_STATE_UNKNOWN,
} from '../constants';
import { getCheckFailedStatus } from '../hooks/get-check-failed-status';
import { getSaveErrorMessage } from '../hooks/get-save-error-message';

const NOT_ACTIVATED_REASON = __( 'Activate Agent Ready to turn this on.', 'elementor' );

const BLOCKING_POPPY_STATES = [ POPPY_STATE_ERROR, POPPY_STATE_NOT_APPLICABLE ];

const isBlockingStatus = ( status ) => BLOCKING_POPPY_STATES.includes( status?.state );

const loadPoppyStatus = () => fetchPoppyStatus()
	.then( ( result ) => ( { status: result?.status ?? null, hasCheckFailed: false } ) )
	.catch( () => ( { status: null, hasCheckFailed: true } ) );

const savePoppyEnabled = ( isEnabled ) => saveAgentReadySettings( {
	[ AGENT_DISCOVERY_SETTINGS_KEY ]: { [ POPPY_SETTINGS_KEY ]: isEnabled },
} );

export const usePoppyFix = ( { initialEnabled, isActivated, hasPoppyRow, scanRanAt, canRescan, rescan } ) => {
	const [ isEnabled, setIsEnabled ] = useState( initialEnabled );
	const [ isTurnedOnSinceScan, setIsTurnedOnSinceScan ] = useState( false );
	const [ isSaving, setIsSaving ] = useState( false );
	const [ saveError, setSaveError ] = useState( '' );
	const [ status, setStatus ] = useState( null );
	const [ hasCheckFailed, setHasCheckFailed ] = useState( false );
	const [ statusRevision, setStatusRevision ] = useState( 0 );
	const [ hasFixAction, setHasFixAction ] = useState( false );
	const isMountedRef = useRef( true );
	const latestRef = useRef( {} );
	const loadedStatusScanRef = useRef( null );
	const shouldCheckStatus = isEnabled && hasPoppyRow;

	latestRef.current = { canRescan, rescan, scanRanAt, shouldCheckStatus, hasPoppyRow };

	useEffect( () => {
		isMountedRef.current = true;

		return () => {
			isMountedRef.current = false;
		};
	}, [] );

	useEffect( () => {
		setIsTurnedOnSinceScan( false );
		setSaveError( '' );
		setHasFixAction( false );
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
	}, [ shouldCheckStatus, scanRanAt, statusRevision ] );

	const applyFix = async () => {
		trackPoppyFixClicked();
		setHasFixAction( true );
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

		if ( ! isMountedRef.current ) {
			return;
		}

		const { shouldCheckStatus: wasCheckingStatus, hasPoppyRow: hasRow } = latestRef.current;

		loadedStatusScanRef.current = ! wasCheckingStatus && hasRow ? { scanRanAt: latestRef.current.scanRanAt } : null;

		setIsEnabled( true );
		setIsTurnedOnSinceScan( true );

		const { status: nextStatus, hasCheckFailed: nextHasCheckFailed } = await loadPoppyStatus();

		if ( ! isMountedRef.current ) {
			return;
		}

		setIsSaving( false );
		setStatus( nextStatus );
		setHasCheckFailed( nextHasCheckFailed );

		if ( ! isBlockingStatus( nextStatus ) && latestRef.current.canRescan ) {
			latestRef.current.rescan();
		}
	};

	const undoFix = async () => {
		setHasFixAction( true );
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
			setIsEnabled( false );
			setIsTurnedOnSinceScan( false );
			setStatus( null );
			setHasCheckFailed( false );
			setIsSaving( false );
		}
	};

	const syncWithDiscovery = useCallback( ( isDiscoveryEnabled ) => {
		setHasFixAction( false );
		setIsEnabled( isDiscoveryEnabled );
		setIsTurnedOnSinceScan( false );
		loadedStatusScanRef.current = null;
		setStatus( null );
		setHasCheckFailed( false );
		setStatusRevision( ( revision ) => revision + 1 );
	}, [] );

	const isBlocked = isEnabled && isBlockingStatus( status );
	const isCheckFailed = isEnabled && ( hasCheckFailed || POPPY_STATE_UNKNOWN === status?.state );

	const getFixMessage = () => {
		if ( isBlocked ) {
			return status.message;
		}

		return isCheckFailed ? status?.message || getCheckFailedStatus().message : '';
	};

	return {
		isPoppyEnabled: isEnabled,
		isPoppyFixSaving: isSaving,
		isPoppyTurnedOnSinceScan: isTurnedOnSinceScan,
		isPoppyBlocked: isBlocked,
		isPoppyAwaitingRescan: isTurnedOnSinceScan && isEnabled && ! isBlocked && ! isCheckFailed,
		poppyFixDisabledReason: isActivated ? null : NOT_ACTIVATED_REASON,
		poppyFixError: saveError,
		hasPoppyFixAction: hasFixAction,
		poppyFixMessage: getFixMessage(),
		syncPoppyWithDiscovery: syncWithDiscovery,
		applyPoppyFix: applyFix,
		undoPoppyFix: undoFix,
	};
};
