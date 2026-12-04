import { useSyncExternalStore } from 'react';
import { getCurrentDocument } from '@elementor/editor-documents';

import { isCustomCssAvailable } from '../config';

export type IndicationKind = 'interactions' | 'css';

export type StructureFilters = Record< IndicationKind, boolean >;

const STORAGE_PREFIX = 'elementor/navigator-structure-filter/';

export const NO_FILTERS: StructureFilters = { interactions: false, css: false };

// Filters apply to one document and last for the browser session.
let cache: { documentId: number | null; filters: StructureFilters } = { documentId: null, filters: NO_FILTERS };
const listeners = new Set< () => void >();

const getStorageKey = ( documentId: number ) => `${ STORAGE_PREFIX }${ documentId }`;

const readFromSession = ( documentId: number ): StructureFilters => {
	try {
		const saved = JSON.parse( sessionStorage.getItem( getStorageKey( documentId ) ) || '{}' )?.item;

		return saved ? { interactions: !! saved.interactions, css: !! saved.css } : NO_FILTERS;
	} catch {
		return NO_FILTERS;
	}
};

const writeToSession = ( documentId: number, filters: StructureFilters ) => {
	try {
		sessionStorage.setItem( getStorageKey( documentId ), JSON.stringify( { item: filters } ) );
	} catch {
		// Session storage may be unavailable or full; the filter then lasts until reload.
	}
};

const withoutUnavailableKinds = ( filters: StructureFilters ): StructureFilters =>
	isCustomCssAvailable() ? filters : { ...filters, css: false };

const getCurrentDocumentId = () => getCurrentDocument()?.id ?? null;

export function getStructureFilters(): StructureFilters {
	const documentId = getCurrentDocumentId();

	// A different document starts from its own saved filters. No listener is notified: nothing changed for them yet.
	if ( documentId !== cache.documentId ) {
		cache = {
			documentId,
			filters: documentId ? withoutUnavailableKinds( readFromSession( documentId ) ) : NO_FILTERS,
		};
	}

	return cache.filters;
}

export function setStructureFilters( filters: StructureFilters ) {
	const documentId = getCurrentDocumentId();
	const next = withoutUnavailableKinds( { interactions: !! filters.interactions, css: !! filters.css } );

	if ( documentId ) {
		writeToSession( documentId, next );
	}

	cache = { documentId, filters: next };
	listeners.forEach( ( listener ) => listener() );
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
