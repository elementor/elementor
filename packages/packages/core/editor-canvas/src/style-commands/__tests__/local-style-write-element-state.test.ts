import { createMockElement, mockHistoryManager } from 'test-utils';
import { createElementStyle, updateElementStyle, type V1Element } from '@elementor/editor-elements';
import { classesPropTypeUtil, colorPropTypeUtil } from '@elementor/editor-props';
import { type StyleDefinition } from '@elementor/editor-styles';
import { ELEMENTS_STYLES_RESERVED_LABEL } from '@elementor/editor-styles-repository';
import { __privateRunCommandSync as runCommandSync } from '@elementor/editor-v1-adapters';

import {
	LOCAL_STYLE_CLASSES_PROP,
	LOCAL_STYLE_META,
	undoableLocalStyleWrite,
} from '../undoable-actions/local-style-write';

jest.mock( '@elementor/editor-v1-adapters', () => ( {
	...jest.requireActual( '@elementor/editor-v1-adapters' ),
	__privateRunCommandSync: jest.fn(),
} ) );

const ELEMENT_ID = 'test-element-id';
const LOCAL_STYLE_ID = 'local-style-id';
const GLOBAL_CLASS_ID = 'global-class-id';
const RED = { color: colorPropTypeUtil.create( '#ff0000' ) };
const BLUE = { color: colorPropTypeUtil.create( '#0000ff' ) };
const LOCAL_STYLE: StyleDefinition = {
	id: LOCAL_STYLE_ID,
	label: ELEMENTS_STYLES_RESERVED_LABEL,
	type: 'class',
	variants: [ { meta: LOCAL_STYLE_META, props: RED, custom_css: null } ],
};

type SettingsCommandArgs = { container: V1Element; settings: Record< string, unknown > };
type WindowWithElementor = { elementor?: { getContainer: ( id: string ) => V1Element | null } };

describe( 'undoableLocalStyleWrite on element state', () => {
	const historyMock = mockHistoryManager();
	const extendedWindow = window as unknown as WindowWithElementor;

	beforeEach( () => {
		historyMock.beforeEach();
		jest.mocked( runCommandSync ).mockImplementation( ( command, args ) => {
			if ( command === 'document/elements/set-settings' ) {
				const { container, settings } = args as SettingsCommandArgs;
				Object.entries( settings ).forEach( ( [ key, value ] ) =>
					container.settings.set( key, value as never )
				);
			}

			return undefined as never;
		} );
	} );

	afterEach( () => {
		historyMock.afterEach();
		delete extendedWindow.elementor;
		jest.resetAllMocks();
	} );

	function setupElement( styles: Record< string, StyleDefinition >, classes: string[] ) {
		const element = createMockElement( {
			model: { id: ELEMENT_ID, styles },
			settings: { [ LOCAL_STYLE_CLASSES_PROP ]: classesPropTypeUtil.create( classes ) },
		} );

		extendedWindow.elementor = {
			...extendedWindow.elementor,
			getContainer: ( id ) => ( id === ELEMENT_ID ? element : null ),
		};

		return {
			getStyles: () => element.model.get( 'styles' ),
			getClasses: () => classesPropTypeUtil.extract( element.settings.get( LOCAL_STYLE_CLASSES_PROP ) ),
		};
	}

	function writeToExistingStyle( styleId: string, props: Parameters< typeof updateElementStyle >[ 0 ][ 'props' ] ) {
		undoableLocalStyleWrite( {
			elementId: ELEMENT_ID,
			write: () => {
				updateElementStyle( { elementId: ELEMENT_ID, styleId, meta: LOCAL_STYLE_META, props } );
				return undefined;
			},
		} );
	}

	it( 'restores the local style and its class when undoing a reset of its last declaration', () => {
		// Arrange
		const { getStyles, getClasses } = setupElement( { [ LOCAL_STYLE_ID ]: LOCAL_STYLE }, [
			GLOBAL_CLASS_ID,
			LOCAL_STYLE_ID,
		] );

		// Act
		writeToExistingStyle( LOCAL_STYLE_ID, { color: null } );

		// Assert
		expect( getStyles() ).toEqual( {} );
		expect( getClasses() ).toEqual( [ GLOBAL_CLASS_ID ] );

		// Act
		historyMock.instance.undo();

		// Assert
		expect( getStyles() ).toEqual( { [ LOCAL_STYLE_ID ]: LOCAL_STYLE } );
		expect( getClasses() ).toEqual( [ GLOBAL_CLASS_ID, LOCAL_STYLE_ID ] );

		// Act
		historyMock.instance.redo();

		// Assert
		expect( getStyles() ).toEqual( {} );
		expect( getClasses() ).toEqual( [ GLOBAL_CLASS_ID ] );
	} );

	it( 'redoes a created style and a later write to it under the same id', () => {
		// Arrange
		const { getStyles, getClasses } = setupElement( {}, [ GLOBAL_CLASS_ID ] );
		undoableLocalStyleWrite( {
			elementId: ELEMENT_ID,
			write: ( styleId ) =>
				createElementStyle( {
					styleId,
					elementId: ELEMENT_ID,
					classesProp: LOCAL_STYLE_CLASSES_PROP,
					label: ELEMENTS_STYLES_RESERVED_LABEL,
					meta: LOCAL_STYLE_META,
					props: RED,
				} ),
		} );
		const createItem = historyMock.instance.get();
		const [ createdStyleId ] = Object.keys( getStyles() ?? {} );
		writeToExistingStyle( createdStyleId, BLUE );
		const updateItem = historyMock.instance.get();

		// Act
		updateItem?.restore( updateItem, false );
		createItem?.restore( createItem, false );

		// Assert
		expect( getStyles() ).toEqual( {} );
		expect( getClasses() ).toEqual( [ GLOBAL_CLASS_ID ] );

		// Act
		createItem?.restore( createItem, true );
		updateItem?.restore( updateItem, true );

		// Assert
		expect( getStyles()?.[ createdStyleId ].variants[ 0 ].props ).toEqual( BLUE );
		expect( getClasses() ).toEqual( [ GLOBAL_CLASS_ID, createdStyleId ] );
	} );
} );
