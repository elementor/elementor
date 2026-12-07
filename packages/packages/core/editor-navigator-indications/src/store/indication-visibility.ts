import { useSyncExternalStore } from 'react';

import { isCustomCssAvailable } from '../config';
import { getLegacyWindow } from '../legacy/types';
import { type IndicationKind } from './structure-filters';

export type IndicationVisibility = Record< IndicationKind, boolean >;

// User preferences, saved per user (see `core/settings/editor-preferences/model.php`).
export const PREFERENCE_KEYS: Record< IndicationKind, string > = {
	interactions: 'structure_indications_interactions',
	css: 'structure_indications_custom_css',
};

const getPreferencesModel = () => getLegacyWindow().elementor?.settings?.editorPreferences?.model;

const isOn = ( value: unknown ) => 'yes' === value || undefined === value || null === value;

let snapshot: IndicationVisibility = { interactions: true, css: true };

export function getIndicationVisibility(): IndicationVisibility {
	const preferences = getPreferencesModel();
	const interactions = preferences ? isOn( preferences.get( PREFERENCE_KEYS.interactions ) ) : true;
	const css = isCustomCssAvailable() && ( preferences ? isOn( preferences.get( PREFERENCE_KEYS.css ) ) : true );

	if ( snapshot.interactions !== interactions || snapshot.css !== css ) {
		snapshot = { interactions, css };
	}

	return snapshot;
}

export function setIndicationVisibility( kind: IndicationKind, isVisible: boolean ) {
	if ( 'css' === kind && ! isCustomCssAvailable() ) {
		return;
	}

	getPreferencesModel()?.set( PREFERENCE_KEYS[ kind ], isVisible ? 'yes' : '' );
}

export function subscribeToIndicationVisibility( listener: () => void ) {
	const preferences = getPreferencesModel();
	const events = Object.values( PREFERENCE_KEYS )
		.map( ( key ) => `change:${ key }` )
		.join( ' ' );

	preferences?.on( events, listener );

	return () => {
		preferences?.off( events, listener );
	};
}

export function useIndicationVisibility() {
	return useSyncExternalStore( subscribeToIndicationVisibility, getIndicationVisibility, getIndicationVisibility );
}
