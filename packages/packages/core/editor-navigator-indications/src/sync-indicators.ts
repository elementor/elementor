import { __privateListenTo as listenTo, routeOpenEvent } from '@elementor/editor-v1-adapters';

import { type StructureChange, subscribeToStructureChanges } from './changes';
import { isNavigatorOpen, refreshNavigatorIndicators } from './legacy/navigator';

// Re-renders the indicators of changed rows, at most once per frame. While the Structure panel is closed nothing
// runs; it catches up when it opens.
export function syncIndicators() {
	let pending: Set< string > | 'all' | null = null;
	let frameId: number | null = null;
	let isStale = false;

	const flush = () => {
		frameId = null;

		const change = pending;

		pending = null;
		refreshNavigatorIndicators( 'all' === change ? null : [ ...( change ?? [] ) ] );
	};

	const onChange = ( change: StructureChange ) => {
		if ( ! isNavigatorOpen() ) {
			isStale = true;

			return;
		}

		if ( 'all' === change || 'all' === pending ) {
			pending = 'all';
		} else {
			pending = new Set( [ ...( pending ?? [] ), ...change ] );
		}

		if ( null === frameId ) {
			frameId = window.requestAnimationFrame( flush );
		}
	};

	const unsubscribes = [
		subscribeToStructureChanges( onChange ),
		listenTo( routeOpenEvent( 'navigator' ), () => {
			if ( isStale ) {
				isStale = false;
				onChange( 'all' );
			}
		} ),
	];

	return () => {
		if ( null !== frameId ) {
			window.cancelAnimationFrame( frameId );
		}

		unsubscribes.forEach( ( unsubscribe ) => unsubscribe() );
	};
}
