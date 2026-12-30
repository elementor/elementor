import { useState } from 'react';

import { FEATURE_MASTER } from '../analytics/agent-ready-events';
import { trackFeatureConflictDetected, trackFeatureToggled } from '../analytics/track-agent-ready-event';
import { saveAgentReadySettings } from '../api';
import { getSaveErrorMessage } from './get-save-error-message';

export const useAllModulesToggle = ( modules ) => {
	const [ isSaving, setIsSaving ] = useState( false );
	const [ saveError, setSaveError ] = useState( '' );

	const toggleableModules = modules.filter( ( module ) => module.isToggleable );
	const isAnyEnabled = toggleableModules.some( ( module ) => module.settings.isEnabled || module.settings.hasPublishedExtras );
	const isAnyModuleSaving = modules.some( ( module ) => module.settings.isSaving );

	const toggleAll = () => {
		const nextIsEnabled = ! isAnyEnabled;
		const previousStates = toggleableModules.map( ( module ) => [ module, module.settings.isEnabled ] );

		trackFeatureToggled( {
			featureName: FEATURE_MASTER,
			isEnabled: nextIsEnabled,
			hasConflict: modules.some( ( module ) => module.settings.hasPhysicalFile ),
		} );
		modules
			.filter( ( module ) => module.settings.hasPhysicalFile )
			.forEach( ( module ) => trackFeatureConflictDetected( { featureName: module.featureName } ) );
		setSaveError( '' );
		setIsSaving( true );
		toggleableModules.forEach( ( module ) => module.settings.setIsEnabled( nextIsEnabled ) );

		return saveAgentReadySettings(
			Object.fromEntries( toggleableModules.map( ( module ) => [
				module.settingsKey,
				{ enabled: nextIsEnabled, ...( ! nextIsEnabled && module.settings.turnOffPatch ) },
			] ) ),
		)
			.then( () => toggleableModules.forEach( ( module ) => module.settings.onToggled?.( nextIsEnabled ) ) )
			.catch( ( reason ) => {
				previousStates.forEach( ( [ module, isEnabled ] ) => module.settings.setIsEnabled( isEnabled ) );
				setSaveError( getSaveErrorMessage( reason ) );
			} )
			.finally( () => setIsSaving( false ) );
	};

	return {
		isAnyEnabled,
		isDisabled: isSaving || isAnyModuleSaving || 0 === toggleableModules.length,
		isSaving,
		saveError,
		toggleAll,
	};
};
