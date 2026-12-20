import { getElementChildren } from './get-element-children';
import { getRandomStyleId } from './get-random-style-id';

const SUB_ADD_TYPE = 'sub-add';

export function regenerateLocalStyleIds( container ) {
	if ( ! container?.model ) {
		return;
	}

	const allElements = getElementChildren( container.model );

	const styledElements = allElements.filter( ( model ) => {
		return model && Object.keys( model.get( 'styles' ) ?? {} ).length > 0;
	} );

	if ( ! styledElements.length ) {
		return;
	}

	updateElementsStyleIdsInsideOut( styledElements );
	syncHistoryModelToRestore( container );
}

function isClassesProp( prop ) {
	return prop.$$type && 'classes' === prop.$$type && Array.isArray( prop.value ) && prop.value.length > 0;
}

function calculateNewStylesAndSettings( element, model, settings ) {
	const originalStyles = model.get( 'styles' );
	const settingsJson = settings?.toJSON() ?? {};

	const classesProps = Object.entries( settingsJson ).filter(
		( [ , propValue ] ) => ( isClassesProp( propValue ) ),
	);

	const newStyles = {};
	const changedIds = {};

	Object.entries( originalStyles ).forEach( ( [ originalStyleId, style ] ) => {
		const newStyleId = getRandomStyleId( element, newStyles );
		newStyles[ newStyleId ] = structuredClone( { ...style, id: newStyleId } );
		changedIds[ originalStyleId ] = newStyleId;
	} );

	const newClassesProps = classesProps.map( ( [ key, value ] ) => {
		return [ key, {
			...value,
			value: value.value.map( ( className ) => changedIds[ className ] ?? className ),
		} ];
	}, {} );

	return {
		newStyles,
		newSettings: Object.fromEntries( newClassesProps ),
	};
}

function updateStyleIdForContainer( container ) {
	const { model, settings } = container;
	const { newStyles, newSettings } = calculateNewStylesAndSettings( container, model, settings );

	$e.internal( 'document/elements/set-settings', { container, settings: newSettings } );
	model.set( 'styles', newStyles );
}

function updateStyleIdForModel( model ) {
	const settings = model.get( 'settings' );
	const { newStyles, newSettings } = calculateNewStylesAndSettings( model, model, settings );

	settings.set( newSettings );
	model.set( 'styles', newStyles );
}

function updateStyleId( model ) {
	const container = window.elementor.getContainer( model.get( 'id' ) );

	// If view exists, update the styles via the container
	if ( container ) {
		updateStyleIdForContainer( container );
		return;
	}

	updateStyleIdForModel( model );
}

function updateElementsStyleIdsInsideOut( styledElements ) {
	styledElements?.reverse().forEach( updateStyleId );
}

function syncHistoryModelToRestore( container ) {
	const history = window.elementor?.documents?.getCurrent?.()?.history;

	if ( ! history?.getActive?.() ) {
		return;
	}

	const currentId = history.getCurrentId?.();

	if ( ! currentId ) {
		return;
	}

	const historyItem = history.getItems?.()?.findWhere?.( { id: currentId } );

	if ( ! historyItem ) {
		return;
	}

	const subItems = historyItem.get( 'items' );

	subItems?.forEach?.( ( subItem ) => {
		if ( ! isMatchingSubAddItem( subItem, container ) ) {
			return;
		}

		subItem.set( 'data', {
			...subItem.get( 'data' ),
			modelToRestore: container.model.toJSON(),
		} );
	} );
}

function isMatchingSubAddItem( subItem, container ) {
	if ( SUB_ADD_TYPE !== subItem.get( 'type' ) ) {
		return false;
	}

	const data = subItem.get( 'data' );

	if ( ! data?.containerToRestore ) {
		return false;
	}

	const isSameContainer = data.containerToRestore === container || data.containerToRestore.id === container.id;
	const isSameModel = ! data.modelToRestore?.id || data.modelToRestore.id === container.id;

	return isSameContainer && isSameModel;
}
