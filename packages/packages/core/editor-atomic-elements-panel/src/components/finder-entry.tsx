import {
	ELEMENTS_PANEL_SELECTION,
	setElementsPanelRestoreTab,
	setElementsPanelSelection,
} from '@elementor/editor-elements-panel';
import { useOnFinderOpenPanel } from '@elementor/editor-panels';
import { __privateOpenRoute as openRoute } from '@elementor/editor-v1-adapters';

import { LEGACY_ELEMENTS_ROUTE } from '../consts';
import { usePanelActions } from '../panel';

export function FinderEntry() {
	const { open } = usePanelActions();

	useOnFinderOpenPanel( 'atomic', () => {
		setElementsPanelSelection( ELEMENTS_PANEL_SELECTION.ATOMIC );
		open();
	} );

	useOnFinderOpenPanel( 'my-widgets', () => {
		setElementsPanelSelection( ELEMENTS_PANEL_SELECTION.ATOMIC );
		setElementsPanelRestoreTab( 'my-widgets' );
		open();
	} );

	useOnFinderOpenPanel( 'classic', () => {
		setElementsPanelSelection( ELEMENTS_PANEL_SELECTION.NON_ATOMIC );
		openRoute( LEGACY_ELEMENTS_ROUTE );
	} );

	return null;
}
