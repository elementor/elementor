import { useEffect, useRef } from 'react';
import { isEditorExperienceEnabled } from '@elementor/editor-sidebar';

import {
	ELEMENTS_PANEL_SELECTION,
	getElementsPanelSelection,
	subscribeToElementsPanelSelection,
	useElementsPanelSelection,
} from './elements-panel-selection';

export function useIsLegacyElementsPanelSelected() {
	const selection = useElementsPanelSelection();

	return isEditorExperienceEnabled() && selection === ELEMENTS_PANEL_SELECTION.NON_ATOMIC;
}

export function useOnSwitchToLegacyElementsPanel( callback: () => void ) {
	const callbackRef = useRef( callback );

	callbackRef.current = callback;

	useEffect( () => {
		let previous = getElementsPanelSelection();

		return subscribeToElementsPanelSelection( () => {
			const next = getElementsPanelSelection();

			if (
				previous === ELEMENTS_PANEL_SELECTION.ATOMIC &&
				next === ELEMENTS_PANEL_SELECTION.NON_ATOMIC &&
				isEditorExperienceEnabled()
			) {
				callbackRef.current();
			}

			previous = next;
		} );
	}, [] );
}
