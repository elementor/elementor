import { useEffect, useRef } from 'react';

const FINDER_OPEN_PANEL_EVENT = 'elementor/finder/open-panel';

export function useOnFinderOpenPanel( panel: string, onOpen: () => void ) {
	const onOpenRef = useRef( onOpen );
	onOpenRef.current = onOpen;

	useEffect( () => {
		const handler = ( event: Event ) => {
			if ( ( event as CustomEvent< { panel?: string } > ).detail?.panel === panel ) {
				onOpenRef.current();
			}
		};

		window.addEventListener( FINDER_OPEN_PANEL_EVENT, handler );

		return () => window.removeEventListener( FINDER_OPEN_PANEL_EVENT, handler );
	}, [ panel ] );
}
