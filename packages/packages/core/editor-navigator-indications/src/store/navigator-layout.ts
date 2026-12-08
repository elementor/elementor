import { useSyncExternalStore } from 'react';
import { addLegacyAction } from '@elementor/editor-v1-adapters';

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

	// The Structure panel may already be showing when this package loads.
	const layout = getNavigatorLayout();

	if ( layout?.getRootModel?.() ) {
		store.set( layout );
	}
}

export function useNavigatorLayout() {
	return useSyncExternalStore( store.subscribe, store.get, store.get );
}
