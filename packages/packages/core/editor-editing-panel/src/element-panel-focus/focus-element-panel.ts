import { type StyleDefinitionID } from '@elementor/editor-styles';

import { setElementState } from './element-state';
import { requestStyleSectionReveal } from './style-section-reveal';

export type ElementPanelTab = 'settings' | 'style' | 'interactions';

export type ElementPanelFocus = {
	elementId: string;
	tab: ElementPanelTab;
	styleId?: StyleDefinitionID;
	// The stable `name` of a style section, e.g. 'Custom CSS'. Not its translated title.
	styleSection?: string;
};

// Sets what the editing panel shows for an element: the tab, the active style and an expanded style section.
// An open panel for that element updates at once; otherwise it applies when the element is next edited.
// It doesn't select the element.
export function focusElementPanel( { elementId, tab, styleId, styleSection }: ElementPanelFocus ) {
	setElementState( elementId, 'tab', tab );

	if ( styleId ) {
		setElementState( elementId, 'active-style-id', styleId );
	}

	if ( styleSection ) {
		requestStyleSectionReveal( { elementId, sectionName: styleSection } );
	}
}
