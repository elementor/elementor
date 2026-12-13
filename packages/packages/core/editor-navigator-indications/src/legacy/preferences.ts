import { __privateRunCommand as runCommand } from '@elementor/editor-v1-adapters';

import { getLegacyWindow } from './types';

export type IndicationKind = 'interactions' | 'css';

// User preferences, saved per user (see `core/settings/editor-preferences/model.php`).
export const PREFERENCE_KEYS: Record< IndicationKind, string > = {
	interactions: 'structure_indications_interactions',
	css: 'structure_indications_custom_css',
};

// A switch is on unless the user turned it off.
const isOn = ( value: unknown ) => 'yes' === value || undefined === value || null === value;

export function isIndicationShown( kind: IndicationKind ) {
	return isOn( getLegacyWindow().elementor?.getPreferences?.( PREFERENCE_KEYS[ kind ] ) );
}

export function setIndicationShown( kind: IndicationKind, isShown: boolean ) {
	const container = getLegacyWindow().elementor?.settings?.editorPreferences?.getEditedView?.().getContainer();

	if ( ! container ) {
		return;
	}

	// Through the settings command, so the change is saved and command listeners see it.
	runCommand( 'document/elements/settings', {
		container,
		settings: { [ PREFERENCE_KEYS[ kind ] ]: isShown ? 'yes' : '' },
		options: { external: true },
	} );
}

export function isPreferencesChange( settings: Record< string, unknown > | undefined ) {
	return Object.values( PREFERENCE_KEYS ).some( ( key ) => key in ( settings ?? {} ) );
}
