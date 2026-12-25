import * as React from 'react';
import { isEditorExperienceEnabled } from '@elementor/editor-sidebar';
import { createLocation } from '@elementor/locations';

export const {
	Slot: ComponentsTabHeaderSlot,
	inject: injectIntoComponentsTabHeader,
	useInjections: useComponentsTabHeaderInjections,
} = createLocation();

export const ComponentsTabInlineHeaderSlot = () => {
	if ( isEditorExperienceEnabled() ) {
		return null;
	}

	return <ComponentsTabHeaderSlot />;
};
