import * as React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';

import { EllipsisWithTooltip } from '../ellipsis-with-tooltip';

type Dimensions = {
	scrollWidth: number;
	clientWidth: number;
	scrollHeight: number;
	clientHeight: number;
};

const FITS: Dimensions = { scrollWidth: 100, clientWidth: 100, scrollHeight: 32, clientHeight: 32 };

const mockResizeObserver = ( dimensions: Dimensions ) => {
	globalThis.ResizeObserver = class {
		constructor( private callback: ResizeObserverCallback ) {}

		observe() {
			this.callback(
				[ { target: dimensions } as unknown as ResizeObserverEntry ],
				this as unknown as ResizeObserver
			);
		}

		unobserve() {}

		disconnect() {}
	};
};

describe( '<EllipsisWithTooltip />', () => {
	const originalResizeObserver = globalThis.ResizeObserver;

	afterEach( () => {
		globalThis.ResizeObserver = originalResizeObserver;
	} );

	it( 'should truncate to a single line by default', () => {
		// Arrange.
		mockResizeObserver( FITS );

		// Act.
		render( <EllipsisWithTooltip title="Short label" /> );

		// Assert.
		const label = screen.getByText( 'Short label' );

		expect( label ).toHaveStyle( { whiteSpace: 'nowrap', textOverflow: 'ellipsis' } );
	} );

	it( 'should clamp to the given number of lines', () => {
		// Arrange.
		mockResizeObserver( FITS );

		// Act.
		render( <EllipsisWithTooltip title="Short label" maxLines={ 2 } /> );

		// Assert.
		const label = screen.getByText( 'Short label' );

		// jsdom drops the -webkit-line-clamp declarations, so assert on the wrapping switch instead.
		expect( label ).toHaveStyle( { whiteSpace: 'normal', overflow: 'hidden' } );
		expect( label ).not.toHaveStyle( { textOverflow: 'ellipsis' } );
	} );

	it( 'should show a tooltip when a multi-line label overflows its height', async () => {
		// Arrange.
		mockResizeObserver( { ...FITS, scrollHeight: 48 } );

		render( <EllipsisWithTooltip title="A very long preset option label" maxLines={ 2 } /> );

		// Act.
		fireEvent.mouseOver( screen.getByText( 'A very long preset option label' ) );

		// Assert.
		expect( await screen.findByRole( 'tooltip' ) ).toHaveTextContent( 'A very long preset option label' );
	} );

	it( 'should not show a tooltip when a multi-line label only overflows its width', () => {
		// Arrange.
		mockResizeObserver( { ...FITS, scrollWidth: 200 } );

		render( <EllipsisWithTooltip title="Fits in two lines" maxLines={ 2 } /> );

		// Act.
		fireEvent.mouseOver( screen.getByText( 'Fits in two lines' ) );

		// Assert.
		expect( screen.queryByRole( 'tooltip' ) ).not.toBeInTheDocument();
	} );

	it( 'should show a tooltip when a single-line label overflows its width', async () => {
		// Arrange.
		mockResizeObserver( { ...FITS, scrollWidth: 200 } );

		render( <EllipsisWithTooltip title="A long single line label" /> );

		// Act.
		fireEvent.mouseOver( screen.getByText( 'A long single line label' ) );

		// Assert.
		expect( await screen.findByRole( 'tooltip' ) ).toHaveTextContent( 'A long single line label' );
	} );
} );
