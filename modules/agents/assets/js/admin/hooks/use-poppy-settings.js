import { useCallback, useEffect, useRef, useState } from 'react';

import { FEATURE_POPPY } from '../analytics/agent-ready-events';
import { trackFeatureToggled, trackPoppyPreviewOpened } from '../analytics/track-agent-ready-event';
import { fetchPoppyStatus, saveAgentReadySettings } from '../api';
import {
	AGENT_DISCOVERY_SETTINGS_KEY,
	POPPY_SETTINGS_KEY,
	POPPY_STATE_NOT_APPLICABLE,
} from '../constants';
import { getCheckFailedStatus } from './get-check-failed-status';
import { getSaveErrorMessage } from './get-save-error-message';

export const usePoppySettings = ( initialState ) => {
	const shouldCheckOnLoad = initialState.enabled && POPPY_STATE_NOT_APPLICABLE !== initialState.status.state;
	const [ isEnabled, setIsEnabled ] = useState( initialState.enabled );
	const [ isChecking, setIsChecking ] = useState( shouldCheckOnLoad );
	const [ status, setStatus ] = useState( initialState.status );
	const [ previewDocument, setPreviewDocument ] = useState( null );
	const [ isPreviewOpen, setIsPreviewOpen ] = useState( false );
	const [ isSaving, setIsSaving ] = useState( false );
	const [ saveError, setSaveError ] = useState( '' );
	const requestIdRef = useRef( 0 );

	const refreshStatus = useCallback( () => {
		requestIdRef.current += 1;
		const requestId = requestIdRef.current;
		const isLatestRequest = () => requestId === requestIdRef.current;

		setIsChecking( true );

		return fetchPoppyStatus()
			.then( ( result ) => {
				if ( isLatestRequest() ) {
					setStatus( result.status );
					setPreviewDocument( result.document );
				}
			} )
			.catch( () => {
				if ( isLatestRequest() ) {
					setStatus( getCheckFailedStatus() );
				}
			} )
			.finally( () => {
				if ( isLatestRequest() ) {
					setIsChecking( false );
				}
			} );
	}, [] );

	useEffect( () => {
		if ( shouldCheckOnLoad ) {
			refreshStatus();
		}
	}, [ refreshStatus, shouldCheckOnLoad ] );

	const syncWithDiscovery = ( isDiscoveryEnabled ) => {
		setIsEnabled( isDiscoveryEnabled );

		return refreshStatus();
	};

	const toggleEnabled = () => {
		const previousIsEnabled = isEnabled;
		const nextIsEnabled = ! isEnabled;

		trackFeatureToggled( { featureName: FEATURE_POPPY, isEnabled: nextIsEnabled, hasConflict: false } );
		setSaveError( '' );
		setIsSaving( true );
		setIsEnabled( nextIsEnabled );

		return saveAgentReadySettings( {
			[ AGENT_DISCOVERY_SETTINGS_KEY ]: { [ POPPY_SETTINGS_KEY ]: nextIsEnabled },
		} )
			.then( refreshStatus )
			.catch( ( reason ) => {
				setIsEnabled( previousIsEnabled );
				setSaveError( getSaveErrorMessage( reason ) );
			} )
			.finally( () => setIsSaving( false ) );
	};

	const openPreview = () => {
		trackPoppyPreviewOpened();
		setIsPreviewOpen( true );

		if ( null === previewDocument ) {
			refreshStatus();
		}
	};

	const closePreview = () => setIsPreviewOpen( false );

	return {
		closePreview,
		fileUrl: initialState.fileUrl,
		isChecking,
		isEnabled,
		isPreviewOpen,
		isSaving,
		openPreview,
		previewDocument,
		refreshStatus,
		saveError,
		siteIdentityUrl: initialState.siteIdentityUrl,
		status,
		syncWithDiscovery,
		toggleEnabled,
	};
};
