import { renderHook } from '@testing-library/react';

import { type EditMode, type ExtendedWindow, registerNavigableEditMode } from '../../edit-mode';
import useRouteStatus from '../use-route-status';
import { mockIsRouteActive } from './test-utils';

describe( 'useRouteStatus', () => {
	it.each( [
		{
			input: {
				isRouteActive: true,
				isKitRouteActive: false,
				isPreviewMode: false,
				options: {},
			},
			expected: true,
		},
		{
			input: {
				isRouteActive: true,
				isKitRouteActive: false,
				isPreviewMode: true,
				options: {
					allowedEditModes: [ 'edit', 'preview' ],
				},
			},
			expected: true,
		},
		{
			input: {
				isRouteActive: false,
				isKitRouteActive: false,
				isPreviewMode: false,
				options: {},
			},
			expected: false,
		},
		{
			input: {
				isRouteActive: true,
				isKitRouteActive: false,
				isPreviewMode: true,
				options: {},
			},
			expected: false,
		},
	] )(
		'should check if the route is active: isRouteActive = $input.isRouteActive, isPreviewMode = $input.isPreviewMode, options: $input.options',
		( { input: { isRouteActive, isKitRouteActive, isPreviewMode, options }, expected } ) => {
			// Arrange
			mockIsRouteActive( ( route ) => ( route === 'panel/global' ? isKitRouteActive : isRouteActive ) );
			mockEditMode( isPreviewMode ? 'preview' : 'edit' );

			// Act.
			const { result } = renderHook( () => useRouteStatus( 'panel/page-settings', options ) );

			// Assert.
			expect( result.current.isActive ).toBe( expected );
		}
	);

	it.each( [
		{
			input: {
				isRouteActive: false,
				isKitRouteActive: false,
				isPreviewMode: false,
				options: {},
			},
			expected: false,
		},
		{
			input: {
				isRouteActive: false,
				isKitRouteActive: false,
				isPreviewMode: true,
				options: {
					allowedEditModes: [ 'edit', 'preview' ],
				},
			},
			expected: false,
		},
		{
			input: {
				isRouteActive: false,
				isKitRouteActive: true,
				isPreviewMode: false,
				options: {
					blockOnKitRoutes: false,
				},
			},
			expected: false,
		},
		{
			input: {
				isRouteActive: false,
				isKitRouteActive: true,
				isPreviewMode: false,
				options: {},
			},
			expected: true,
		},
		{
			input: {
				isRouteActive: false,
				isKitRouteActive: false,
				isPreviewMode: true,
				options: {},
			},
			expected: true,
		},
	] )(
		'should check if the route is blocked: isKitRouteActive = $input.isKitRouteActive, isPreviewMode = $input.isPreviewMode, options: $input.options',
		( { input: { isRouteActive, isKitRouteActive, isPreviewMode, options }, expected } ) => {
			// Arrange
			mockIsRouteActive( ( route ) => ( route === 'panel/global' ? isKitRouteActive : isRouteActive ) );
			mockEditMode( isPreviewMode ? 'preview' : 'edit' );

			// Act.
			const { result } = renderHook( () => useRouteStatus( 'panel/page-settings', options ) );

			// Assert.
			expect( result.current.isBlocked ).toBe( expected );
		}
	);
} );

describe( 'useRouteStatus navigable edit modes', () => {
	let unregister: () => void;

	afterEach( () => {
		unregister?.();
	} );

	it( 'should not block default callers in a registered navigable edit mode', () => {
		// Arrange.
		unregister = registerNavigableEditMode( 'design-system' );
		mockIsRouteActive( () => false );
		mockEditMode( 'design-system' );

		// Act.
		const { result } = renderHook( () => useRouteStatus( 'panel/page-settings' ) );

		// Assert.
		expect( result.current.isBlocked ).toBe( false );
	} );

	it( 'should keep blocking callers that pass allowedEditModes explicitly', () => {
		// Arrange.
		unregister = registerNavigableEditMode( 'design-system' );
		mockIsRouteActive( () => false );
		mockEditMode( 'design-system' );

		// Act.
		const { result } = renderHook( () => useRouteStatus( 'navigator', { allowedEditModes: [ 'edit' ] } ) );

		// Assert.
		expect( result.current.isBlocked ).toBe( true );
	} );

	it( 'should block again after the mode is unregistered', () => {
		// Arrange.
		unregister = registerNavigableEditMode( 'design-system' );
		unregister();
		mockIsRouteActive( () => false );
		mockEditMode( 'design-system' );

		// Act.
		const { result } = renderHook( () => useRouteStatus( 'panel/page-settings' ) );

		// Assert.
		expect( result.current.isBlocked ).toBe( true );
	} );

	it( 'should still block other non-edit modes when a mode is registered', () => {
		// Arrange.
		unregister = registerNavigableEditMode( 'design-system' );
		mockIsRouteActive( () => false );
		mockEditMode( 'preview' );

		// Act.
		const { result } = renderHook( () => useRouteStatus( 'panel/page-settings' ) );

		// Assert.
		expect( result.current.isBlocked ).toBe( true );
	} );
} );

function mockEditMode( editMode: EditMode ) {
	( window as unknown as ExtendedWindow ).elementor = {
		changeEditMode: () => {},
		channels: {
			dataEditMode: {
				request: () => editMode,
			},
		},
	};
}
