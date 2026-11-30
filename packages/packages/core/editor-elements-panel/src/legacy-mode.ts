import { useEffect, useRef } from 'react';

import {
	ELEMENTS_PANEL_SELECTION,
	getElementsPanelSelection,
	subscribeToElementsPanelSelection,
	useElementsPanelSelection,
} from './elements-panel-selection';
import { isAtomicElementsPanelEnabled } from './gate';

export function useIsLegacyElementsPanelSelected() {
	const selection = useElementsPanelSelection();

	return isAtomicElementsPanelEnabled() && selection === ELEMENTS_PANEL_SELECTION.NON_ATOMIC;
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
				isAtomicElementsPanelEnabled()
			) {
				callbackRef.current();
			}

			previous = next;
		} );
	}, [] );
}
