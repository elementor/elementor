import {
	ELEMENTS_PANEL_SELECTION,
	setElementsPanelRestoreTab,
	setElementsPanelSelection,
} from '@elementor/editor-elements-panel';
import { useOnFinderOpenPanel } from '@elementor/editor-panels';
import { __privateOpenRoute as openRoute } from '@elementor/editor-v1-adapters';

import { LEGACY_ELEMENTS_ROUTE, SET_TAB_EVENT } from '../consts';
import { usePanelActions, usePanelStatus } from '../panel';

export function FinderEntry() {
	const { open } = usePanelActions();
	const { isOpen, isBlocked } = usePanelStatus();

	useOnFinderOpenPanel( 'atomic', () => {
		if ( isBlocked ) {
			return;
		}

		setElementsPanelSelection( ELEMENTS_PANEL_SELECTION.ATOMIC );
		open();
	} );

	useOnFinderOpenPanel( 'my-widgets', () => {
		if ( isBlocked ) {
			return;
		}

		setElementsPanelSelection( ELEMENTS_PANEL_SELECTION.ATOMIC );

		if ( isOpen ) {
			window.dispatchEvent( new CustomEvent( SET_TAB_EVENT, { detail: 'my-widgets' } ) );

			return;
		}

		setElementsPanelRestoreTab( 'my-widgets' );
		open();
	} );

	useOnFinderOpenPanel( 'classic', () => {
		if ( isBlocked ) {
			return;
		}

		setElementsPanelSelection( ELEMENTS_PANEL_SELECTION.NON_ATOMIC );
		openRoute( LEGACY_ELEMENTS_ROUTE );
	} );

	return null;
}
