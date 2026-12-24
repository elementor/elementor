import { buildCompositeWidgetId } from 'test-utils';
import { addLegacyFilter } from '@elementor/editor-v1-adapters';

import {
	COMPOSITE_WIDGET_ICON,
	DRAG_HELPER_ICON_FILTER,
	initNavigatorIcon,
	NAVIGATOR_ICON_FILTER,
	resolveNavigatorIcon,
} from '../init-navigator-icon';

jest.mock( '@elementor/editor-v1-adapters', () => ( {
	...jest.requireActual( '@elementor/editor-v1-adapters' ),
	addLegacyFilter: jest.fn(),
} ) );

const FLEXBOX_ICON = 'eicon-flexbox';

function createModel( attributes: Record< string, unknown > ) {
	return { get: ( key: string ) => attributes[ key ] };
}

describe( 'initNavigatorIcon', () => {
	it( 'should register the icon resolver for the navigator and the canvas drag helper', () => {
		// Act
		initNavigatorIcon();

		// Assert
		expect( addLegacyFilter ).toHaveBeenCalledWith( NAVIGATOR_ICON_FILTER, resolveNavigatorIcon );
		expect( addLegacyFilter ).toHaveBeenCalledWith( DRAG_HELPER_ICON_FILTER, resolveNavigatorIcon );
	} );
} );

describe( 'resolveNavigatorIcon', () => {
	it( 'should return the composite widget icon for a widget root', () => {
		// Arrange
		const model = createModel( { widget: { id: buildCompositeWidgetId( 'icon-button' ), version: 1 } } );

		// Act
		const icon = resolveNavigatorIcon( FLEXBOX_ICON, model );

		// Assert
		expect( icon ).toBe( COMPOSITE_WIDGET_ICON );
	} );

	it( 'should keep the element icon when there is no widget marker', () => {
		// Arrange
		const model = createModel( {} );

		// Act
		const icon = resolveNavigatorIcon( FLEXBOX_ICON, model );

		// Assert
		expect( icon ).toBe( FLEXBOX_ICON );
	} );

	it( 'should keep the element icon for a widget part', () => {
		// Arrange
		const model = createModel( { part: 'icon' } );

		// Act
		const icon = resolveNavigatorIcon( FLEXBOX_ICON, model );

		// Assert
		expect( icon ).toBe( FLEXBOX_ICON );
	} );
} );
