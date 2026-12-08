import { type StyleDefinitionID } from '@elementor/editor-styles';
import { setSessionStorageItem } from '@elementor/session';

import { SECTION_REVEAL_KEY, type SectionRevealRequest } from './section-reveal';

export type ElementPanelTab = 'settings' | 'style' | 'interactions';

export type ElementPanelFocus = {
	elementId: string;
	tab: ElementPanelTab;
	styleId?: StyleDefinitionID;
	// The stable `name` of a style section, e.g. `CUSTOM_CSS_SECTION_NAME`. Not its translated title.
	styleSection?: string;
};

const getKey = ( elementId: string, key: string ) => `elementor/editor-state/${ elementId }/${ key }`;

// Sets what the editing panel shows for an element: the tab, the active style and a style section to open.
// It writes the same per-element state the panel keeps, so an open panel updates at once, and a closed one
// shows it when the element is next edited. It doesn't select the element.
export function focusElementPanel( { elementId, tab, styleId, styleSection }: ElementPanelFocus ) {
	setSessionStorageItem( getKey( elementId, 'tab' ), tab );

	if ( styleId ) {
		setSessionStorageItem( getKey( elementId, 'active-style-id' ), styleId );
	}

	// Always written, so an earlier request for another section can't still fire after this focus.
	const request: SectionRevealRequest | null = styleSection
		? { sectionName: styleSection, requestedAt: Date.now() }
		: null;

	setSessionStorageItem( getKey( elementId, SECTION_REVEAL_KEY ), request );
}
