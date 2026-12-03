import { isV4NavigatorElement } from './feature';

const decodeCustomCss = ( raw ) => {
	if ( typeof raw !== 'string' ) {
		return '';
	}

	const decoded = window.elementorV2?.utils?.decodeString?.( raw, raw ) ?? raw;

	return decoded.trim();
};

const variantHasCustomCss = ( variant ) => decodeCustomCss( variant?.custom_css?.raw ) !== '';

const styleDefinitionHasCustomCss = ( style ) => {
	if ( ! style?.variants ) {
		return false;
	}

	return style.variants.some( variantHasCustomCss );
};

const getEditorElementsApi = () => window.elementorV2?.editorElements;

const getStylesRepository = () => window.elementorV2?.editorStylesRepository?.stylesRepository;

const countInteractionItems = ( interactions ) => {
	if ( ! interactions ) {
		return 0;
	}

	try {
		const payload = 'string' === typeof interactions ? JSON.parse( interactions ) : interactions;

		if ( ! payload || 'object' !== typeof payload ) {
			return 0;
		}

		const items = payload.items;

		return Array.isArray( items ) ? items.length : 0;
	} catch {
		return 0;
	}
};

export const getInteractionCount = ( model ) => {
	if ( ! isV4NavigatorElement( model ) ) {
		return 0;
	}

	const id = model.get( 'id' );
	const editorElements = getEditorElementsApi();

	if ( editorElements?.getElementInteractions ) {
		try {
			const { items } = editorElements.getElementInteractions( id ) ?? {};

			if ( Array.isArray( items ) ) {
				return items.length;
			}
		} catch {
			// Older documents may store invalid serialized interaction data.
		}
	}

	const containerInteractions = elementor?.getContainer?.( id )?.model?.get?.( 'interactions' );
	const fromContainer = countInteractionItems( containerInteractions );

	if ( fromContainer > 0 ) {
		return fromContainer;
	}

	return countInteractionItems( model.get( 'interactions' ) );
};

const getLocalStyles = ( model ) => {
	const id = model.get( 'id' );
	const apiStyles = getEditorElementsApi()?.getElementStyles?.( id );

	if ( apiStyles ) {
		return Object.values( apiStyles );
	}

	const styles = model.get( 'styles' );

	return styles ? Object.values( styles ) : [];
};

const getAppliedClassIds = ( model ) => {
	const settings = model.get( 'settings' )?.attributes ?? model.get( 'settings' )?.toJSON?.() ?? {};

	return Object.values( settings )
		.filter( ( value ) => 'classes' === value?.$$type && Array.isArray( value.value ) )
		.flatMap( ( value ) => value.value );
};

const getGlobalStyleById = ( styleId ) => {
	const repository = getStylesRepository();

	if ( ! repository?.all ) {
		return null;
	}

	return repository.all().find( ( style ) => style.id === styleId ) ?? null;
};

export const resolveCustomCssNavigation = ( model ) => {
	if ( ! isV4NavigatorElement( model ) ) {
		return null;
	}

	const localStyles = getLocalStyles( model );
	const localWithCss = localStyles.find( styleDefinitionHasCustomCss );

	if ( localWithCss ) {
		return { source: 'local', styleId: localWithCss.id };
	}

	for ( const classId of getAppliedClassIds( model ) ) {
		const globalStyle = getGlobalStyleById( classId );

		if ( globalStyle && styleDefinitionHasCustomCss( globalStyle ) ) {
			return { source: 'class', styleId: classId };
		}
	}

	return null;
};

let customCssOnLayerCache = null;

export const runWithLayerMatchCache = ( callback ) => {
	customCssOnLayerCache = new Map();

	try {
		return callback();
	} finally {
		customCssOnLayerCache = null;
	}
};

const readCustomCssOnLayer = ( model ) => {
	const cacheKey = model.get( 'id' );

	if ( customCssOnLayerCache?.has( cacheKey ) ) {
		return customCssOnLayerCache.get( cacheKey );
	}

	const hasCss = !! resolveCustomCssNavigation( model );

	customCssOnLayerCache?.set( cacheKey, hasCss );

	return hasCss;
};

export const hasCustomCssOnLayer = ( model ) => {
	if ( customCssOnLayerCache ) {
		return readCustomCssOnLayer( model );
	}

	return !! resolveCustomCssNavigation( model );
};

export const layerMatchesStructureFilter = ( model, filters ) => {
	if ( ! isV4NavigatorElement( model ) ) {
		return false;
	}

	const matchesInteractions = filters.interactions && getInteractionCount( model ) > 0;
	const matchesCss = filters.css && hasCustomCssOnLayer( model );

	return matchesInteractions || matchesCss;
};
