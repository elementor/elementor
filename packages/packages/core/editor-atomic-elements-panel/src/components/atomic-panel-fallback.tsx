import { useEffect } from 'react';
import { __privateSetElementsPanelSelection as setElementsPanelSelection } from '@elementor/editor-elements-panel';

type Props = {
	close: () => Promise< void >;
};

export function AtomicPanelFallback( { close }: Props ) {
	useEffect( () => {
		setElementsPanelSelection( 'non_atomic' );
		close();
	}, [ close ] );

	return null;
}
