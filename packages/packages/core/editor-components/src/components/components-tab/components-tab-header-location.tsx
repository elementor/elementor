import * as React from 'react';
import { isEditorExperienceEnabled } from '@elementor/editor-sidebar';
import { createLocation } from '@elementor/locations';

export const {
	Slot: ComponentsTabHeaderSlot,
	inject: injectIntoComponentsTabHeader,
	useInjections: useComponentsTabHeaderInjections,
} = createLocation();

// With the Editor Experience the Components panel has a header of its own that holds the slot.
// The legacy elements-panel tab has none, so the slot stays inline beside the search field there.
export const ComponentsTabInlineHeaderSlot = () => {
	if ( isEditorExperienceEnabled() ) {
		return null;
	}

	return <ComponentsTabHeaderSlot />;
};
