import { setSessionStorageItem } from '@elementor/session';

import { getLegacyWindow, type LegacyModel } from './types';

type Focus = {
	elementId: string;
	tab: 'settings' | 'style' | 'interactions';
	styleId?: string;
	// The editing panel keys a section's open state by its title.
	sectionTitle?: string;
};

// Same keys the editing panel reads from session storage when it opens an element (see `useStateByElement`).
const getKey = ( elementId: string, key: string ) => `elementor/editor-state/${ elementId }/${ key }`;

// Stores what the editing panel should show for an element, then opens it. The panel reads that state when it
// mounts, so an element that is already being edited is deselected first and mounts again.
export function focusElementPanel( model: LegacyModel, { elementId, tab, styleId, sectionTitle }: Focus ) {
	setSessionStorageItem( getKey( elementId, 'tab' ), tab );

	if ( styleId ) {
		setSessionStorageItem( getKey( elementId, 'active-style-id' ), styleId );
	}

	if ( sectionTitle ) {
		setSessionStorageItem( getKey( elementId, sectionTitle ), true );
	}

	getLegacyWindow().$e?.run( 'document/elements/deselect-all' );

	model.trigger?.( 'request:edit', { scrollIntoView: true } );
}
