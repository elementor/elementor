import { useEffect } from 'react';
import { ELEMENTS_PANEL_SELECTION, setElementsPanelSelection } from '@elementor/editor-elements-panel';

import { disableLegacyHiding } from '../legacy-hiding/legacy-hiding-state';

type Props = {
	close: () => Promise< void >;
};

export function AtomicPanelFallback( { close }: Props ) {
	useEffect( () => {
		disableLegacyHiding();
		setElementsPanelSelection( ELEMENTS_PANEL_SELECTION.NON_ATOMIC );
		close();
	}, [ close ] );

	return null;
}
