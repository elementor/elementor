import { useSyncExternalStore } from 'react';

import { createStore } from './create-store';

export type FilterResult = {
	isActive: boolean;
	matchCount: number;
};

const store = createStore< FilterResult >( { isActive: false, matchCount: 0 } );

export const getFilterResult = store.get;

export function setFilterResult( result: FilterResult ) {
	const current = store.get();

	if ( current.isActive !== result.isActive || current.matchCount !== result.matchCount ) {
		store.set( result );
	}
}

export function useFilterResult() {
	return useSyncExternalStore( store.subscribe, store.get, store.get );
}
