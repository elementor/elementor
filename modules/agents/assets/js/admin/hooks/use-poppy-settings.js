import { useCallback, useEffect, useState } from 'react';
import { __ } from '@wordpress/i18n';

import { FEATURE_POPPY } from '../analytics/agent-ready-events';
import { trackFeatureToggled, trackPoppyPreviewOpened } from '../analytics/track-agent-ready-event';
import { fetchPoppyStatus, saveAgentReadySettings } from '../api';
import {
	AGENT_DISCOVERY_SETTINGS_KEY,
	POPPY_REASON_CHECK_FAILED,
	POPPY_REASON_DISCOVERY_OFF,
	POPPY_SETTINGS_KEY,
	POPPY_STATE_NOT_APPLICABLE,
	POPPY_STATE_UNKNOWN,
} from '../constants';
import { getSaveErrorMessage } from './get-save-error-message';

const getCheckFailedStatus = () => ( {
	state: POPPY_STATE_UNKNOWN,
	reason: POPPY_REASON_CHECK_FAILED,
	message: __( 'Elementor couldn’t check the file right now. Try again in a moment.', 'elementor' ),
} );

const getDiscoveryOffStatus = () => ( {
	state: POPPY_STATE_NOT_APPLICABLE,
	reason: POPPY_REASON_DISCOVERY_OFF,
	message: __( 'Turn on Agent discovery to publish this file.', 'elementor' ),
} );

export const usePoppySettings = ( initialState, isDiscoveryEnabled ) => {
	const shouldCheckOnLoad = initialState.enabled && POPPY_STATE_NOT_APPLICABLE !== initialState.status.state;
	const [ isEnabled, setIsEnabled ] = useState( initialState.enabled );
	const [ isChecking, setIsChecking ] = useState( shouldCheckOnLoad );
	const [ status, setStatus ] = useState( initialState.status );
	const [ previewDocument, setPreviewDocument ] = useState( null );
	const [ isPreviewOpen, setIsPreviewOpen ] = useState( false );
	const [ isSaving, setIsSaving ] = useState( false );
	const [ saveError, setSaveError ] = useState( '' );

	const refreshStatus = useCallback( () => {
		setIsChecking( true );

		return fetchPoppyStatus()
			.then( ( result ) => {
				setStatus( result.status );
				setPreviewDocument( result.document );
			} )
			.catch( () => setStatus( getCheckFailedStatus() ) )
			.finally( () => setIsChecking( false ) );
	}, [] );

	useEffect( () => {
		if ( shouldCheckOnLoad ) {
			refreshStatus();
		}
	}, [ refreshStatus, shouldCheckOnLoad ] );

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
		status: isDiscoveryEnabled ? status : getDiscoveryOffStatus(),
		toggleEnabled,
	};
};
