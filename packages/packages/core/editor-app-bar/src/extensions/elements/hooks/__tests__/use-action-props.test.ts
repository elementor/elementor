import { useAtomicElementsPanelStatus } from '@elementor/editor-atomic-elements-panel';
import {
	__privateOpenRoute as openRoute,
	__privateUseRouteStatus as useRouteStatus,
} from '@elementor/editor-v1-adapters';
import { renderHook } from '@testing-library/react';

import useActionProps from '../use-action-props';

jest.mock( '@elementor/editor-v1-adapters', () => ( {
	__privateOpenRoute: jest.fn(),
	__privateUseRouteStatus: jest.fn( () => ( { isActive: true, isBlocked: true } ) ),
} ) );

jest.mock( '@elementor/editor-atomic-elements-panel', () => ( {
	useAtomicElementsPanelStatus: jest.fn( () => ( { isOpen: false, isBlocked: false } ) ),
} ) );

describe( '@elementor/editor-app-bar - useElementsPanelActionProps', () => {
	beforeEach( () => {
		jest.mocked( useRouteStatus ).mockReturnValue( { isActive: true, isBlocked: true } );
		jest.mocked( useAtomicElementsPanelStatus ).mockReturnValue( { isOpen: false, isBlocked: false } );
	} );

	it( 'should open the elements panel on click', () => {
		// Arrange.
		const { result } = renderHook( () => useActionProps() );

		// Act.
		result.current.onClick();

		// Assert.
		expect( openRoute ).toHaveBeenCalledTimes( 1 );
		expect( openRoute ).toHaveBeenCalledWith( 'panel/elements/categories' );
	} );

	it( 'should have the correct props for disabled and selected', () => {
		// Act.
		const { result } = renderHook( () => useActionProps() );

		// Assert.
		expect( result.current.selected ).toBe( true );
		expect( result.current.disabled ).toBe( true );
		expect( useRouteStatus ).toHaveBeenCalledTimes( 1 );
		expect( useRouteStatus ).toHaveBeenCalledWith( 'panel/elements' );
	} );

	it( 'should expose a stable untranslated DOM id', () => {
		// Act.
		const { result } = renderHook( () => useActionProps() );

		// Assert.
		expect( result.current.id ).toBe( 'ele-add-element' );
	} );

	it( 'should be selected when only the atomic elements panel is open', () => {
		// Arrange.
		jest.mocked( useRouteStatus ).mockReturnValue( { isActive: false, isBlocked: false } );
		jest.mocked( useAtomicElementsPanelStatus ).mockReturnValue( { isOpen: true, isBlocked: false } );

		// Act.
		const { result } = renderHook( () => useActionProps() );

		// Assert.
		expect( result.current.selected ).toBe( true );
	} );

	it( 'should not be selected when neither elements panel is open', () => {
		// Arrange.
		jest.mocked( useRouteStatus ).mockReturnValue( { isActive: false, isBlocked: false } );

		// Act.
		const { result } = renderHook( () => useActionProps() );

		// Assert.
		expect( result.current.selected ).toBe( false );
	} );
} );
