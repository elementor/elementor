import { renderHook } from '@testing-library/react';

import { useElement } from '../../contexts/element-context';
import { useDefaultPanelSettings } from '../use-default-panel-settings';

jest.mock( '../../contexts/element-context' );

const getDefaultsFor = ( type: string ) => {
	jest.mocked( useElement ).mockReturnValue( {
		element: { type, id: 'mock-id' },
	} as ReturnType< typeof useElement > );

	const { result } = renderHook( () => useDefaultPanelSettings() );

	return result.current;
};

describe( 'useDefaultPanelSettings', () => {
	it( 'opens Content and Menu Settings for a Menu, leaving Settings closed', () => {
		// Act.
		const defaults = getDefaultsFor( 'e-menu' );

		// Assert.
		expect( defaults.defaultSectionsExpanded.settings ).toEqual( [ 'content', 'menu-settings' ] );
	} );

	it.each( [ 'e-menu-submenu', 'e-menu-submenu-trigger' ] )( 'opens only the first section for %s', ( type ) => {
		// Act.
		const defaults = getDefaultsFor( type );

		// Assert.
		expect( defaults.defaultSectionsExpanded.settings ).toEqual( [ 'content' ] );
	} );

	it( 'keeps Content and Settings open for a Menu item', () => {
		// Act.
		const defaults = getDefaultsFor( 'e-menu-item' );

		// Assert.
		expect( defaults.defaultSectionsExpanded.settings ).toEqual( [ 'content', 'settings' ] );
	} );
} );
