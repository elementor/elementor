import { ELEMENTS_PANEL_SELECTION, setElementsPanelSelection } from '@elementor/editor-elements-panel';
import { useOnFinderOpenPanel } from '@elementor/editor-panels';

import { usePanelActions } from './panel';

export function ComponentsFinderEntry() {
	const { open } = usePanelActions();

	useOnFinderOpenPanel( 'components', () => {
		setElementsPanelSelection( ELEMENTS_PANEL_SELECTION.ATOMIC );
		open();
	} );

	return null;
}
