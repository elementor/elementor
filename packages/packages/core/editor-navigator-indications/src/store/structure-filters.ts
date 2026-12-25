import { useSyncExternalStore } from 'react';
import { getSessionStorageItem, setSessionStorageItem } from '@elementor/session';

import { isCustomCssAvailable } from '../config';
import { getCurrentDocumentId } from '../legacy/navigator';
import { type IndicationKind } from '../legacy/preferences';

export type StructureFilters = Record< IndicationKind, boolean >;

export const NO_FILTERS: StructureFilters = { interactions: false, css: false };

// Filters apply to one document and last for the browser session.
const getKey = ( documentId: number ) => `elementor/navigator-structure-filter/${ documentId }`;

let snapshot: { documentId: number | null; filters: StructureFilters } = { documentId: null, filters: NO_FILTERS };
const listeners = new Set< () => void >();

const normalize = ( filters: Partial< StructureFilters > | undefined ): StructureFilters => ( {
	interactions: !! filters?.interactions,
	css: isCustomCssAvailable() && !! filters?.css,
} );

export function getStructureFilters(): StructureFilters {
	const documentId = getCurrentDocumentId();

	if ( documentId !== snapshot.documentId ) {
		snapshot = {
			documentId,
			filters: documentId
				? normalize( getSessionStorageItem< StructureFilters >( getKey( documentId ) ) )
				: NO_FILTERS,
		};
	}

	return snapshot.filters;
}

const notify = () => listeners.forEach( ( listener ) => listener() );

export function setStructureFilters( filters: StructureFilters ) {
	const documentId = getCurrentDocumentId();
	const next = normalize( filters );

	if ( documentId ) {
		setSessionStorageItem( getKey( documentId ), next );
	}

	snapshot = { documentId, filters: next };
	notify();
}

// Tells subscribers to read the filters again, e.g. when the Structure panel shows another document.
export function refreshStructureFilters() {
	getStructureFilters();
	notify();
}

export const isFiltering = ( filters: StructureFilters ) => filters.interactions || filters.css;

export function subscribeToStructureFilters( listener: () => void ) {
	listeners.add( listener );

	return () => {
		listeners.delete( listener );
	};
}

export function useStructureFilters() {
	return useSyncExternalStore( subscribeToStructureFilters, getStructureFilters, getStructureFilters );
}
