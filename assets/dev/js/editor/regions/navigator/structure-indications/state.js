const INDICATION_INTERACTIONS_KEY = 'structure_indications_interactions';
const INDICATION_CUSTOM_CSS_KEY = 'structure_indications_custom_css';
const FILTER_STORAGE_PREFIX = 'elementor/navigator-structure-filter/';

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

export const getIndicationVisibility = () => {
	const preferences = elementor.settings?.editorPreferences?.model;

	if ( ! preferences ) {
		return { interactions: true, css: true };
	}

	return {
		interactions: preferences.get( INDICATION_INTERACTIONS_KEY ) !== '',
		css: preferences.get( INDICATION_CUSTOM_CSS_KEY ) !== '',
	};
};

export const setIndicationVisibility = ( kind, isVisible ) => {
	const preferences = elementor.settings?.editorPreferences?.model;

	if ( ! preferences ) {
		return;
	}

	const key = 'interactions' === kind ? INDICATION_INTERACTIONS_KEY : INDICATION_CUSTOM_CSS_KEY;

	preferences.set( key, isVisible ? 'yes' : '' );
	elementor.settings.editorPreferences.save();
};

const getFilterStorageKey = () => {
	const documentId = elementor.documents?.getCurrentId?.();

	if ( ! documentId ) {
		return null;
	}

	return `${ FILTER_STORAGE_PREFIX }${ documentId }`;
};

export const getStructureFilters = () => {
	const storageKey = getFilterStorageKey();
	const saved = storageKey ? parseSessionItem( storageKey ) : undefined;

	return {
		interactions: !! saved?.interactions,
		css: !! saved?.css,
	};
};

export const setStructureFilters = ( filters ) => {
	const storageKey = getFilterStorageKey();

	if ( ! storageKey ) {
		return;
	}

	writeSessionItem( storageKey, filters );
};

export const isStructureFiltering = () => {
	const filters = getStructureFilters();

	return filters.interactions || filters.css;
};