import { useSyncExternalStore } from 'react';
import { __privateListenTo as listenTo, addLegacyAction, v1ReadyEvent } from '@elementor/editor-v1-adapters';

import { getNavigatorLayout } from '../legacy/navigator';
import { type NavigatorLayout } from '../legacy/types';
import { createStore } from './create-store';

// The Structure panel layout that is showing. It is created again for every loaded document.
const store = createStore< NavigatorLayout | null >( null );

export const getCurrentNavigatorLayout = store.get;

export function trackNavigatorLayout() {
	addLegacyAction< [ NavigatorLayout ] >( 'navigator/layout/show', ( layout ) => store.set( layout ) );
	addLegacyAction< [ NavigatorLayout ] >( 'navigator/layout/destroy', ( layout ) => {
		if ( store.get() === layout ) {
			store.set( null );
		}
	} );

	// The Structure panel may already be showing: when this package loads, or by the time v1 is ready. The editor
	// shows it right after `elementor/init`, before v1 is ready, so the actions above can be added too late for it.
	const pickUpShownLayout = () => {
		const layout = getNavigatorLayout();

		if ( layout?.getRootModel?.() && store.get() !== layout ) {
			store.set( layout );
		}
	};

	pickUpShownLayout();
	listenTo( v1ReadyEvent(), pickUpShownLayout );
}

export function useNavigatorLayout() {
	return useSyncExternalStore( store.subscribe, store.get, store.get );
}
