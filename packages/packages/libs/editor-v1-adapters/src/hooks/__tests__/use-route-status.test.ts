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

	beforeEach( () => {
		unregister = registerNavigableEditMode( 'design-system' );
		mockIsRouteActive( () => false );
	} );

	afterEach( () => {
		unregister();
	} );

	it.each( [
		{ name: 'default callers in a navigable mode', mode: 'design-system', options: undefined, blocked: false },
		{
			name: 'callers with explicit allowedEditModes',
			mode: 'design-system',
			options: { allowedEditModes: [ 'edit' ] },
			blocked: true,
		},
		{ name: 'other non-edit modes', mode: 'preview', options: undefined, blocked: true },
	] )( 'should set isBlocked to $blocked for $name', ( { mode, options, blocked } ) => {
		// Arrange.
		mockEditMode( mode );

		// Act.
		const { result } = renderHook( () => useRouteStatus( 'panel/page-settings', options ) );

		// Assert.
		expect( result.current.isBlocked ).toBe( blocked );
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
