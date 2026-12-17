import { useOnFinderOpenPanel } from '@elementor/editor-panels';

import { usePanelActions } from './panel';

export function SiteContentFinderEntry() {
	const { open } = usePanelActions();

	useOnFinderOpenPanel( 'site-content', () => {
		open();
	} );

	return null;
}
