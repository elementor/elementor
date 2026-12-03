const INDICATION_INTERACTIONS_KEY = 'structure_indications_interactions';
const INDICATION_CUSTOM_CSS_KEY = 'structure_indications_custom_css';
const FILTER_STORAGE_PREFIX = 'elementor/navigator-structure-filter/';

import { isStructureCustomCssAvailable } from './feature';

const DEFAULT_STRUCTURE_FILTERS = {
	interactions: false,
	css: false,
};

const withoutUnavailableCustomCss = ( state ) => {
	if ( isStructureCustomCssAvailable() ) {
		return state;
	}

	return {
		...state,
		css: false,
	};
};

let inMemoryStructureFilters = null;

const parseSessionItem = ( key ) => {
	try {
		const stored = sessionStorage.getItem( key );

		return stored ? JSON.parse( stored )?.item : undefined;
	} catch {
		return undefined;
	}
};

const writeSessionItem = ( key, item ) => {
	try {
		sessionStorage.setItem( key, JSON.stringify( { item } ) );
	} catch {
		// Session storage may be unavailable or full.
	}
};

const readIndicationPreference = ( preferences, key ) => {
	const value = preferences.get( key );

	if ( 'yes' === value ) {
		return true;
	}

	if ( '' === value || 'no' === value ) {
		return false;
	}

	return true;
};

export const getIndicationVisibility = () => {
	const preferences = elementor.settings?.editorPreferences?.model;

	if ( ! preferences ) {
		return { interactions: true, css: true };
	}

	return withoutUnavailableCustomCss( {
		interactions: readIndicationPreference( preferences, INDICATION_INTERACTIONS_KEY ),
		css: readIndicationPreference( preferences, INDICATION_CUSTOM_CSS_KEY ),
	} );
};

export const setIndicationVisibility = ( kind, isVisible ) => {
	const preferences = elementor.settings?.editorPreferences?.model;

	if ( ! preferences ) {
		return;
	}

	if ( 'css' === kind && ! isStructureCustomCssAvailable() ) {
		return;
	}

	const key = 'interactions' === kind ? INDICATION_INTERACTIONS_KEY : INDICATION_CUSTOM_CSS_KEY;
	const nextValue = isVisible ? 'yes' : '';
	const isCurrentlyVisible = preferences.get( key ) !== '';

	if ( isCurrentlyVisible === isVisible ) {
		return;
	}

	preferences.set( key, nextValue );
};

const getFilterStorageKey = () => {
	const documentId = elementor.documents?.getCurrentId?.();

	if ( ! documentId ) {
		return null;
	}

	return `${ FILTER_STORAGE_PREFIX }${ documentId }`;
};

const readStructureFiltersFromStorage = () => {
	const storageKey = getFilterStorageKey();

	if ( ! storageKey ) {
		return null;
	}

	const saved = parseSessionItem( storageKey );

	if ( undefined === saved ) {
		return null;
	}

	return {
		interactions: !! saved.interactions,
		css: !! saved.css,
	};
};

export const getStructureFilters = () => {
	const fromStorage = readStructureFiltersFromStorage();

	if ( fromStorage ) {
		return withoutUnavailableCustomCss( fromStorage );
	}

	return withoutUnavailableCustomCss( inMemoryStructureFilters ?? { ...DEFAULT_STRUCTURE_FILTERS } );
};

export const setStructureFilters = ( filters ) => {
	inMemoryStructureFilters = withoutUnavailableCustomCss( {
		interactions: !! filters.interactions,
		css: !! filters.css,
	} );

	const storageKey = getFilterStorageKey();

	if ( ! storageKey ) {
		return;
	}

	writeSessionItem( storageKey, inMemoryStructureFilters );
};

export const isStructureFiltering = () => {
	const filters = getStructureFilters();

	return filters.interactions || filters.css;
};
