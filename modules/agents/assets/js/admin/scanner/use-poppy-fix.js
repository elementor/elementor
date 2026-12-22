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
import { getSaveErrorMessage } from '../hooks/get-save-error-message';

const NOT_ACTIVATED_REASON = __( 'Activate Agent Ready to turn this on.', 'elementor' );

const DISCOVERY_OFF_REASON = __( 'Turn on Agent discovery to publish this file.', 'elementor' );

const BLOCKING_POPPY_STATES = [ POPPY_STATE_ERROR, POPPY_STATE_NOT_APPLICABLE ];

const isBlockingStatus = ( status ) => BLOCKING_POPPY_STATES.includes( status?.state );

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
	const isMountedRef = useRef( true );
	const latestRef = useRef( { canRescan, rescan } );
	const isEnabled = isStoredEnabled && isDiscoveryEnabled;
	const shouldCheckStatus = isEnabled && hasPoppyRow;

	latestRef.current = { canRescan, rescan };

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

		fetchPoppyStatus()
			.then( ( result ) => isMountedRef.current && setStatus( result?.status ?? null ) )
			.catch( () => null );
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

		const nextStatus = await fetchPoppyStatus().then( ( result ) => result?.status ?? null ).catch( () => null );

		if ( ! isMountedRef.current ) {
			return;
		}

		setIsStoredEnabled( true );
		setIsTurnedOnSinceScan( true );
		setStatus( nextStatus );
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

		if ( isMountedRef.current ) {
			setIsStoredEnabled( false );
			setIsTurnedOnSinceScan( false );
			setStatus( null );
			setIsSaving( false );
		}
	};

	return {
		isPoppyEnabled: isEnabled,
		isPoppyFixSaving: isSaving,
		isPoppyTurnedOnSinceScan: isTurnedOnSinceScan,
		isPoppyBlocked: isEnabled && isBlockingStatus( status ),
		poppyFixDisabledReason: getDisabledReason( isActivated, isDiscoveryEnabled ),
		poppyFixError: saveError,
		poppyFixMessage: isEnabled && isBlockingStatus( status ) ? status.message : '',
		applyPoppyFix: applyFix,
		undoPoppyFix: undoFix,
	};
};
