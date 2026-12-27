import { renderHook } from '@testing-library/react';

import { useElement } from '../../contexts/element-context';
import { registerElementPanelDefaultsResolver, useDefaultPanelSettings } from '../use-default-panel-settings';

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

	describe( 'defaults resolvers', () => {
		const resolvedDefaults = {
			defaultSectionsExpanded: { settings: [ 'content' ], style: [] },
			defaultTab: 'settings',
		};

		let unregister: () => void;

		afterEach( () => {
			unregister?.();
		} );

		it( 'uses the resolved defaults over the element type defaults', () => {
			// Arrange.
			unregister = registerElementPanelDefaultsResolver( ( element ) =>
				element.id === 'mock-id' ? resolvedDefaults : null
			);

			// Act.
			const defaults = getDefaultsFor( 'e-flexbox' );

			// Assert.
			expect( defaults ).toBe( resolvedDefaults );
		} );

		it( 'falls back to the element type defaults when no resolver matches', () => {
			// Arrange.
			unregister = registerElementPanelDefaultsResolver( () => null );

			// Act.
			const defaults = getDefaultsFor( 'e-flexbox' );

			// Assert.
			expect( defaults.defaultTab ).toBe( 'style' );
		} );

		it( 'stops using a resolver once it is unregistered', () => {
			// Arrange.
			registerElementPanelDefaultsResolver( () => resolvedDefaults )();

			// Act.
			const defaults = getDefaultsFor( 'e-flexbox' );

			// Assert.
			expect( defaults.defaultTab ).toBe( 'style' );
		} );
	} );
} );
