import { isStructureIndicationElement, isV4NavigatorElement } from './feature';

const LEGACY_CUSTOM_CSS_SETTING_KEYS = [ 'custom_css', '_element_custom_css' ];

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

const getInteractionCountFromModel = ( model ) => {
	const interactions = model.get( 'interactions' );

	try {
		const payload = 'string' === typeof interactions ? JSON.parse( interactions ) : interactions;
		const items = payload?.items;

		return Array.isArray( items ) ? items.length : 0;
	} catch {
		return 0;
	}
};

export const getInteractionCount = ( model ) => {
	if ( ! isStructureIndicationElement( model ) ) {
		return 0;
	}

	const id = model.get( 'id' );

	if ( isV4NavigatorElement( model ) ) {
		const apiCount = getEditorElementsApi()?.getElementInteractions?.( id )?.items?.length;

		if ( 'number' === typeof apiCount ) {
			return apiCount;
		}
	}

	return getInteractionCountFromModel( model );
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
		.filter( ( value ) => value?.$$type === 'classes' && Array.isArray( value.value ) )
		.flatMap( ( value ) => value.value );
};

const getGlobalStyleById = ( styleId ) => {
	const repository = getStylesRepository();

	if ( ! repository?.all ) {
		return null;
	}

	return repository.all().find( ( style ) => style.id === styleId ) ?? null;
};

const hasLegacyCustomCss = ( model ) => {
	const settings = model.get( 'settings' )?.attributes ?? model.get( 'settings' )?.toJSON?.() ?? {};

	return LEGACY_CUSTOM_CSS_SETTING_KEYS.some( ( key ) => decodeCustomCss( settings[ key ] ) !== '' );
};

export const resolveCustomCssNavigation = ( model ) => {
	if ( ! isStructureIndicationElement( model ) ) {
		return null;
	}

	if ( isV4NavigatorElement( model ) ) {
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
	}

	if ( hasLegacyCustomCss( model ) ) {
		return { source: 'legacy' };
	}

	return null;
};

export const hasCustomCssOnLayer = ( model ) => !! resolveCustomCssNavigation( model );

export const layerMatchesStructureFilter = ( model, filters ) => {
	if ( ! isStructureIndicationElement( model ) ) {
		return false;
	}

	const matchesInteractions = filters.interactions && getInteractionCount( model ) > 0;
	const matchesCss = filters.css && hasCustomCssOnLayer( model );

	return matchesInteractions || matchesCss;
};