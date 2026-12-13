import { useIsLegacyElementsPanelSelected } from '@elementor/editor-elements-panel';
import { useOnFinderOpenPanel } from '@elementor/editor-panels';

import { usePanelActions } from './panel';

export function ComponentsFinderEntry() {
	const isLegacy = useIsLegacyElementsPanelSelected();
	const { open } = usePanelActions();

	useOnFinderOpenPanel( 'components', () => {
		if ( ! isLegacy ) {
			open();
		}
	} );

	return null;
}
