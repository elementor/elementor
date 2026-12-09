import { addLegacyFilter } from '@elementor/editor-v1-adapters';

import { createIconButtonDefinition } from '../../__tests__/icon-button-definition-fixture';
import { setCompositeWidgetDefinitions } from '../../__tests__/set-composite-widget-definitions';
import { COMPOSITE_WIDGET_ICON_NAME } from '../../navigator/init-navigator-icon';
import { resolveNavigatorTitle } from '../../navigator/init-navigator-title';
import { HANDLE_ICON_FILTER, HANDLE_TITLE_FILTER, initHandle, resolveHandleIcon } from '../init-handle';

jest.mock( '@elementor/editor-v1-adapters', () => ( {
	...jest.requireActual( '@elementor/editor-v1-adapters' ),
	addLegacyFilter: jest.fn(),
} ) );

const HANDLE_ICON = 'handle';
const DIV_BLOCK_TITLE = 'Div Block';
const DEFINITION = createIconButtonDefinition();

function createModel( attributes: Record< string, unknown > ) {
	return { get: ( key: string ) => attributes[ key ] };
}

describe( 'initHandle', () => {
	it( 'should register the icon and title resolvers for the canvas handle', () => {
		// Act
		initHandle();

		// Assert
		expect( addLegacyFilter ).toHaveBeenCalledWith( HANDLE_ICON_FILTER, resolveHandleIcon );
		expect( addLegacyFilter ).toHaveBeenCalledWith( HANDLE_TITLE_FILTER, resolveNavigatorTitle );
	} );
} );

describe( 'resolveHandleIcon', () => {
	it( 'should return the composite widget icon name for a widget root', () => {
		// Arrange
		const model = createModel( { widget: { id: DEFINITION.id, version: DEFINITION.version } } );

		// Act
		const icon = resolveHandleIcon( HANDLE_ICON, model );

		// Assert
		expect( icon ).toBe( COMPOSITE_WIDGET_ICON_NAME );
	} );

	it.each( [
		[ 'a widget part', { part: 'icon' } ],
		[ 'an element without markers', {} ],
	] )( 'should keep the handle icon for %s', ( _, attributes ) => {
		// Arrange
		const model = createModel( attributes );

		// Act
		const icon = resolveHandleIcon( HANDLE_ICON, model );

		// Assert
		expect( icon ).toBe( HANDLE_ICON );
	} );
} );

describe( 'handle title', () => {
	beforeEach( () => {
		setCompositeWidgetDefinitions( { [ DEFINITION.id ]: DEFINITION } );
	} );

	it( 'should resolve to the widget title for a widget root', () => {
		// Arrange
		const model = createModel( { widget: { id: DEFINITION.id, version: DEFINITION.version } } );

		// Act
		const title = resolveNavigatorTitle( DIV_BLOCK_TITLE, model );

		// Assert
		expect( title ).toBe( DEFINITION.title );
	} );
} );
