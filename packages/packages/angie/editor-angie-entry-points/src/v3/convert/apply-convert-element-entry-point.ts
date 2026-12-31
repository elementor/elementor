import { createElement, deleteElement, getContainer, type V1ElementModelProps } from '@elementor/editor-elements';
import { httpService } from '@elementor/http-client';
import { __ } from '@wordpress/i18n';

export const CONVERT_ELEMENT_ACTION_NAME = 'convert-to-atomic-element';

const TYPES_URL = 'elementor/v1/legacy-converter/types';
const CONVERT_URL = 'elementor/v1/legacy-converter/convert';

type TypesResponse = { data?: string[] };

type ConvertResponse = {
	data?: {
		elements?: V1ElementModelProps[];
		report?: { counts?: Record< string, number > };
	};
};

type WidgetModel = {
	get: ( key: string ) => unknown;
};

type WidgetElementView = {
	/** Set before the view is constructed, which is when the context-menu filter runs. */
	options?: { model?: WidgetModel };
	getContainer: () => { id: string };
};

type ContextMenuAction = {
	name?: string;
	icon?: string;
	title?: string;
	isEnabled?: () => boolean;
	callback?: () => void;
};

type ContextMenuGroup = {
	name: string;
	actions: ContextMenuAction[];
};

type EditorGlobals = {
	elementor?: {
		helpers?: { isAtomicWidget?: ( model: unknown ) => boolean };
		selection?: { isMultiple?: () => boolean };
	};
};

const getEditor = () => ( window as unknown as EditorGlobals ).elementor;

let convertibleTypes: Set< string > | null = null;

/**
 * The classic widget types the site's legacy converter has a mapper for. Read once per editor load; until
 * it arrives (or when the converter is off) no widget offers the action.
 */
export const loadConvertibleTypes = async (): Promise< Set< string > > => {
	try {
		const response = await httpService().get< TypesResponse >( TYPES_URL );

		convertibleTypes = new Set( response.data?.data ?? [] );
	} catch {
		convertibleTypes = new Set();
	}

	return convertibleTypes;
};

export const resetConvertibleTypes = (): void => {
	convertibleTypes = null;
};

const newElementId = (): string => Math.random().toString( 16 ).slice( 2, 9 ).padEnd( 7, '0' );

/**
 * The converter keeps the legacy ids, which template insert can afford because the legacy elements are not
 * on the page. Here they are, so every element of the result gets a fresh id: the same id would make the new
 * element go when the old one is removed, and a missing id on a child resolves to the document and loops.
 *
 * @param model
 */
export const withNewIds = ( model: V1ElementModelProps ): V1ElementModelProps => {
	const { elements, ...rest } = model as V1ElementModelProps & { elements?: V1ElementModelProps[] };

	return {
		...rest,
		id: newElementId(),
		...( elements ? { elements: elements.map( withNewIds ) } : {} ),
	} as V1ElementModelProps;
};

/**
 * Whether the site's legacy converter maps this widget's type (false until the types are loaded).
 *
 * @param model
 */
export const hasConverterMapper = ( model: WidgetModel ): boolean =>
	convertibleTypes?.has( String( model.get( 'widgetType' ) ?? '' ) ) ?? false;

const isClassicWidget = ( view: WidgetElementView ): boolean => {
	const model = view.options?.model;

	if ( ! model || 'widget' !== model.get( 'elType' ) ) {
		return false;
	}

	return ! getEditor()?.helpers?.isAtomicWidget?.( model );
};

/**
 * Replaces one classic widget on the page with the atomic elements the site's legacy converter maps it
 * to: the same deterministic conversion template insert runs, with no AI. The result lands where the widget
 * was, and the widget is removed; both steps are in the history.
 *
 * @param elementId
 */
export const convertWidgetInPlace = async ( elementId: string ): Promise< number > => {
	const container = getContainer( elementId );

	if ( ! container?.parent ) {
		throw new Error( `Element "${ elementId }" has no parent to convert into.` );
	}

	const response = await httpService().post< ConvertResponse >( CONVERT_URL, {
		elements: [ container.model.toJSON() ],
	} );

	const { elements = [], report } = response.data?.data ?? {};
	const converted = ( report?.counts?.converted ?? 0 ) + ( report?.counts?.partial ?? 0 );

	if ( 0 === converted || 0 === elements.length ) {
		return 0;
	}

	const parent = container.parent;
	const index = container.view?._index ?? 0;

	elements.forEach( ( model, offset ) => {
		createElement( { container: parent, model: withNewIds( model ), options: { at: index + offset } } );
	} );

	deleteElement( { container } );

	return elements.length;
};

const convertAndReport = ( view: WidgetElementView ): void => {
	convertWidgetInPlace( view.getContainer().id ).catch( ( error ) => {
		// eslint-disable-next-line no-console
		console.error( 'Failed to convert the widget to atomic elements:', error );
	} );
};

/**
 * Adds "Convert to atomic element" to a classic widget's context menu when the site's legacy converter
 * maps its type. Unlike the AI route, this changes the page: the widget becomes its atomic equivalent.
 *
 * @param groups
 * @param currentElement
 */
export function applyConvertElementContextMenu(
	groups: ContextMenuGroup[],
	currentElement: WidgetElementView
): ContextMenuGroup[] {
	const model = currentElement.options?.model;

	if ( ! model || ! isClassicWidget( currentElement ) || ! hasConverterMapper( model ) ) {
		return groups;
	}

	const saveGroup = groups.find( ( group ) => 'save' === group.name );

	if ( ! saveGroup || saveGroup.actions.some( ( action ) => CONVERT_ELEMENT_ACTION_NAME === action.name ) ) {
		return groups;
	}

	saveGroup.actions.unshift( {
		name: CONVERT_ELEMENT_ACTION_NAME,
		icon: 'eicon-atomic',
		title: __( 'Convert to atomic element', 'elementor' ),
		isEnabled: () => ! getEditor()?.selection?.isMultiple?.(),
		callback: () => convertAndReport( currentElement ),
	} );

	return groups;
}
