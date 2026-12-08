import * as React from 'react';
import { render, screen } from '@testing-library/react';

import { usePerfectScrollbar } from '../use-perfect-scrollbar';

type ScrollbarWindow = Window & { PerfectScrollbar?: unknown };

function Scrollable() {
	const contentRef = usePerfectScrollbar();

	return (
		<main>
			<div ref={ contentRef }>content</div>
		</main>
	);
}

describe( 'usePerfectScrollbar', () => {
	afterEach( () => {
		delete ( window as ScrollbarWindow ).PerfectScrollbar;
	} );

	it( 'should attach the editor scrollbar to the scroll container and destroy it on unmount', () => {
		// Arrange.
		const destroy = jest.fn();
		const PerfectScrollbar = jest.fn( () => ( { isRtl: true, update: jest.fn(), destroy } ) );
		( window as ScrollbarWindow ).PerfectScrollbar = PerfectScrollbar;

		// Act.
		const { unmount } = render( <Scrollable /> );

		// Assert.
		expect( PerfectScrollbar ).toHaveBeenCalledWith( screen.getByRole( 'main' ), { suppressScrollX: true } );
		expect( destroy ).not.toHaveBeenCalled();

		// Act.
		unmount();

		// Assert.
		expect( destroy ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'should keep the native scrollbar when the editor scrollbar is not available', () => {
		// Act & Assert.
		expect( () => render( <Scrollable /> ) ).not.toThrow();
	} );
} );
