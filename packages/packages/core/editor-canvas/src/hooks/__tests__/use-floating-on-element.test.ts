import { autoUpdate } from '@floating-ui/react';
import { renderHook } from '@testing-library/react';

import { useFloatingOnElement } from '../use-floating-on-element';

type WhileElementsMounted = (
	reference: Element,
	floating: HTMLElement,
	update: () => void
) => ( () => void ) | undefined;

const mockUseFloating = jest.fn();

jest.mock( '@floating-ui/react', () => ( {
	autoUpdate: jest.fn(),
	offset: jest.fn(),
	size: jest.fn(),
	useFloating: ( ...args: unknown[] ) => mockUseFloating( ...args ),
} ) );

describe( 'useFloatingOnElement', () => {
	beforeEach( () => {
		jest.clearAllMocks();

		mockUseFloating.mockReturnValue( {
			refs: { setReference: jest.fn(), setFloating: jest.fn(), floating: { current: null } },
			floatingStyles: {},
			context: {},
		} );
	} );

	const getWhileElementsMounted = (): WhileElementsMounted => {
		renderHook( () => useFloatingOnElement( { element: document.createElement( 'div' ), isSelected: true } ) );

		return mockUseFloating.mock.calls[ 0 ][ 0 ].whileElementsMounted;
	};

	it( 'should follow the reference frame by frame so the outline tracks layout-only moves', () => {
		// Arrange
		const whileElementsMounted = getWhileElementsMounted();
		const reference = document.createElement( 'div' );
		const floating = document.createElement( 'div' );
		const update = jest.fn();

		// Act
		whileElementsMounted( reference, floating, update );

		// Assert
		expect( autoUpdate ).toHaveBeenCalledWith( reference, floating, update, { animationFrame: true } );
	} );

	it( 'should hand back the cleanup that autoUpdate returns', () => {
		// Arrange
		const cleanup = jest.fn();

		( autoUpdate as jest.Mock ).mockReturnValue( cleanup );

		const whileElementsMounted = getWhileElementsMounted();

		// Act
		const result = whileElementsMounted(
			document.createElement( 'div' ),
			document.createElement( 'div' ),
			jest.fn()
		);

		// Assert
		expect( result ).toBe( cleanup );
	} );

	it( 'should be visible while the element is selected', () => {
		// Act
		const { result } = renderHook( () =>
			useFloatingOnElement( { element: document.createElement( 'div' ), isSelected: true } )
		);

		// Assert
		expect( result.current.isVisible ).toBe( true );
	} );

	it( 'should not be visible when the element is neither selected nor hovered', () => {
		// Act
		const { result } = renderHook( () =>
			useFloatingOnElement( { element: document.createElement( 'div' ), isSelected: false } )
		);

		// Assert
		expect( result.current.isVisible ).toBe( false );
	} );
} );
