import { useState } from 'react';

import { FEATURE_WELL_KNOWN } from '../analytics/agent-ready-events';
import { trackFeatureToggled } from '../analytics/track-agent-ready-event';
import { saveAgentReadySettings } from '../api';
import { AGENT_DISCOVERY_SETTINGS_KEY, POPPY_SETTINGS_KEY } from '../constants';
import { getSaveErrorMessage } from './get-save-error-message';
import { usePoppySettings } from './use-poppy-settings';

export const useAgentDiscoverySettings = ( initialState ) => {
	const [ isEnabled, setIsEnabled ] = useState( initialState.enabled );
	const [ isSaving, setIsSaving ] = useState( false );
	const [ saveError, setSaveError ] = useState( '' );
	const poppy = usePoppySettings( initialState.poppy );
	const isAnySaving = isSaving || poppy.isSaving;

	const toggleEnabled = () => {
		const previousIsEnabled = isEnabled;
		const nextIsEnabled = ! isEnabled;

		trackFeatureToggled( { featureName: FEATURE_WELL_KNOWN, isEnabled: nextIsEnabled, hasConflict: false } );
		setSaveError( '' );
		setIsSaving( true );
		setIsEnabled( nextIsEnabled );

		return saveAgentReadySettings( {
			[ AGENT_DISCOVERY_SETTINGS_KEY ]: { enabled: nextIsEnabled },
		} )
			.then( () => poppy.syncWithDiscovery( nextIsEnabled ) )
			.catch( ( reason ) => {
				setIsEnabled( previousIsEnabled );
				setSaveError( getSaveErrorMessage( reason ) );
			} )
			.finally( () => setIsSaving( false ) );
	};

	return {
		files: initialState.files,
		hasPublishedExtras: poppy.isEnabled,
		isEnabled,
		isSaving: isAnySaving,
		onToggled: poppy.syncWithDiscovery,
		poppy: { ...poppy, isSaving: isAnySaving },
		saveError,
		setIsEnabled,
		toggleEnabled,
		turnOffPatch: { [ POPPY_SETTINGS_KEY ]: false },
	};
};
