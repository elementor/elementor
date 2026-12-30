import { mockHistoryManager } from 'test-utils';
import { deleteElementStyle, getElementStyles, updateElementStyle } from '@elementor/editor-elements';
import { colorPropTypeUtil } from '@elementor/editor-props';
import { type StyleDefinition, type StyleDefinitionVariant } from '@elementor/editor-styles';

import { LOCAL_STYLE_META, undoableLocalStyleWrite } from '../undoable-actions/local-style-write';

jest.mock( '@elementor/editor-elements' );

const ELEMENT_ID = 'test-element-id';
const LOCAL_STYLE_ID = 'local-style-id';
const CREATED_STYLE_ID = 'created-style-id';
const PREVIOUS_PROPS = { color: colorPropTypeUtil.create( '#111111' ) };
const LOCAL_STYLE_WITH_VARIANT: StyleDefinition = {
	id: LOCAL_STYLE_ID,
	label: 'local',
	type: 'class',
	variants: [ { meta: LOCAL_STYLE_META, props: PREVIOUS_PROPS, custom_css: null } ],
};
const TABLET_META: StyleDefinitionVariant[ 'meta' ] = { breakpoint: 'tablet', state: null };
const TABLET_PROPS = { color: colorPropTypeUtil.create( '#222222' ) };
const LOCAL_STYLE_WITH_TABLET_VARIANT: StyleDefinition = {
	...LOCAL_STYLE_WITH_VARIANT,
	variants: [
		{ meta: LOCAL_STYLE_META, props: PREVIOUS_PROPS, custom_css: null },
		{ meta: TABLET_META, props: TABLET_PROPS, custom_css: null },
	],
};
const LOCAL_STYLE_WITHOUT_VARIANT: StyleDefinition = {
	...LOCAL_STYLE_WITH_VARIANT,
	variants: [],
};

describe( 'undoableLocalStyleWrite', () => {
	const historyMock = mockHistoryManager();

	beforeEach( () => {
		historyMock.beforeEach();
	} );

	afterEach( () => {
		historyMock.afterEach();
		jest.resetAllMocks();
	} );

	it( 'deletes the local style created by the write when undone', () => {
		// Arrange
		jest.mocked( getElementStyles ).mockReturnValue( {} );
		const write = jest.fn( () => CREATED_STYLE_ID );

		// Act
		undoableLocalStyleWrite( { elementId: ELEMENT_ID, write } );
		historyMock.instance.undo();

		// Assert
		expect( write ).toHaveBeenCalledTimes( 1 );
		expect( deleteElementStyle ).toHaveBeenCalledWith( ELEMENT_ID, CREATED_STYLE_ID );
	} );

	it( 'restores the previous local variant when the write updated the existing local style', () => {
		// Arrange
		jest.mocked( getElementStyles ).mockReturnValue( {
			[ LOCAL_STYLE_ID ]: LOCAL_STYLE_WITH_VARIANT,
		} );
		const write = jest.fn( () => undefined );

		// Act
		undoableLocalStyleWrite( { elementId: ELEMENT_ID, write } );
		historyMock.instance.undo();

		// Assert
		expect( updateElementStyle ).toHaveBeenLastCalledWith( {
			elementId: ELEMENT_ID,
			styleId: LOCAL_STYLE_ID,
			meta: LOCAL_STYLE_META,
			props: PREVIOUS_PROPS,
			custom_css: null,
			mode: 'replace',
		} );
	} );

	it( 'empties the local variant the write added when the local style had no variant', () => {
		// Arrange
		jest.mocked( getElementStyles ).mockReturnValue( {
			[ LOCAL_STYLE_ID ]: LOCAL_STYLE_WITHOUT_VARIANT,
		} );
		const write = jest.fn( () => undefined );

		// Act
		undoableLocalStyleWrite( { elementId: ELEMENT_ID, write } );
		historyMock.instance.undo();

		// Assert
		expect( updateElementStyle ).toHaveBeenLastCalledWith( {
			elementId: ELEMENT_ID,
			styleId: LOCAL_STYLE_ID,
			meta: LOCAL_STYLE_META,
			props: {},
			custom_css: null,
			mode: 'replace',
		} );
	} );

	it( 'reuses the created style id when redone', () => {
		// Arrange
		jest.mocked( getElementStyles ).mockReturnValue( {} );
		const write = jest.fn( ( styleId?: string ) => styleId ?? CREATED_STYLE_ID );

		// Act
		undoableLocalStyleWrite( { elementId: ELEMENT_ID, write } );
		historyMock.instance.undo();
		historyMock.instance.redo();

		// Assert
		expect( write ).toHaveBeenNthCalledWith( 1, undefined );
		expect( write ).toHaveBeenNthCalledWith( 2, CREATED_STYLE_ID );
	} );

	it( 'restores the previous tablet variant when undone with tablet meta', () => {
		// Arrange
		jest.mocked( getElementStyles ).mockReturnValue( {
			[ LOCAL_STYLE_ID ]: LOCAL_STYLE_WITH_TABLET_VARIANT,
		} );
		const write = jest.fn( () => undefined );

		// Act
		undoableLocalStyleWrite( { elementId: ELEMENT_ID, write, meta: TABLET_META } );
		historyMock.instance.undo();

		// Assert
		expect( updateElementStyle ).toHaveBeenLastCalledWith( {
			elementId: ELEMENT_ID,
			styleId: LOCAL_STYLE_ID,
			meta: TABLET_META,
			props: TABLET_PROPS,
			custom_css: null,
			mode: 'replace',
		} );
	} );

	it( 'leaves the desktop variant untouched when undoing the first tablet write', () => {
		// Arrange
		jest.mocked( getElementStyles ).mockReturnValue( {
			[ LOCAL_STYLE_ID ]: LOCAL_STYLE_WITH_VARIANT,
		} );
		const write = jest.fn( () => undefined );

		// Act
		undoableLocalStyleWrite( { elementId: ELEMENT_ID, write, meta: TABLET_META } );
		historyMock.instance.undo();

		// Assert
		expect( updateElementStyle ).toHaveBeenCalledTimes( 1 );
		expect( updateElementStyle ).toHaveBeenLastCalledWith( {
			elementId: ELEMENT_ID,
			styleId: LOCAL_STYLE_ID,
			meta: TABLET_META,
			props: {},
			custom_css: null,
			mode: 'replace',
		} );
	} );

	it( 'reapplies the tablet write when redone', () => {
		// Arrange
		jest.mocked( getElementStyles ).mockReturnValue( {
			[ LOCAL_STYLE_ID ]: LOCAL_STYLE_WITH_TABLET_VARIANT,
		} );
		const write = jest.fn( () => undefined );

		// Act
		undoableLocalStyleWrite( { elementId: ELEMENT_ID, write, meta: TABLET_META } );
		historyMock.instance.undo();
		historyMock.instance.redo();

		// Assert
		expect( write ).toHaveBeenCalledTimes( 2 );
	} );
} );
