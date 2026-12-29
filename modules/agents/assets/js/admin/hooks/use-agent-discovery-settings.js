import { useState } from 'react';

import { FEATURE_WELL_KNOWN } from '../analytics/agent-ready-events';
import { trackFeatureToggled } from '../analytics/track-agent-ready-event';
import { saveAgentReadySettings } from '../api';
import { AGENT_DISCOVERY_SETTINGS_KEY } from '../constants';
import { getSaveErrorMessage } from './get-save-error-message';
import { usePoppySettings } from './use-poppy-settings';

export const useAgentDiscoverySettings = ( initialState ) => {
	const [ isEnabled, setIsEnabled ] = useState( initialState.enabled );
	const [ isSaving, setIsSaving ] = useState( false );
	const [ saveError, setSaveError ] = useState( '' );
	const poppy = usePoppySettings( initialState.poppy, isEnabled );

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
			.then( () => nextIsEnabled && poppy.turnOnWithDiscovery() )
			.catch( ( reason ) => {
				setIsEnabled( previousIsEnabled );
				setSaveError( getSaveErrorMessage( reason ) );
			} )
			.finally( () => setIsSaving( false ) );
	};

	return {
		files: initialState.files,
		isEnabled,
		isSaving,
		onTurnedOn: poppy.turnOnWithDiscovery,
		poppy,
		saveError,
		setIsEnabled,
		toggleEnabled,
	};
};
