import * as React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';

import { createLibraryWidget } from '../../__tests__/create-library-widget';
import { type LibraryWidget } from '../../types';
import { WidgetPage } from '../widget-page';

const COVER = 'https://example.com/pricing/cover.webp';
const SECOND = 'https://example.com/pricing/second.webp';

const renderPage = ( overrides: Partial< LibraryWidget > = {} ) =>
	render( <WidgetPage widget={ createLibraryWidget( overrides ) } onBack={ jest.fn() } /> );

describe( 'WidgetPage', () => {
	it( 'should show the image selected in the thumbnails', () => {
		// Arrange.
		renderPage( { images: [ COVER, SECOND ] } );
		expect( screen.getByRole( 'img', { name: 'Pricing card, image 1 of 2' } ) ).toHaveAttribute( 'src', COVER );
		expect( screen.getByRole( 'button', { name: 'Show image 1 of 2' } ) ).toHaveAttribute( 'aria-pressed', 'true' );

		// Act.
		fireEvent.click( screen.getByRole( 'button', { name: 'Show image 2 of 2' } ) );

		// Assert.
		expect( screen.getByRole( 'img', { name: 'Pricing card, image 2 of 2' } ) ).toHaveAttribute( 'src', SECOND );
		expect( screen.getByRole( 'button', { name: 'Show image 2 of 2' } ) ).toHaveAttribute( 'aria-pressed', 'true' );
		expect( screen.getByRole( 'button', { name: 'Show image 1 of 2' } ) ).toHaveAttribute(
			'aria-pressed',
			'false'
		);
	} );

	it( 'should not show thumbnails for a single image', () => {
		// Act.
		renderPage( { images: [ COVER ] } );

		// Assert.
		expect( screen.getByRole( 'img' ) ).toHaveAttribute( 'src', COVER );
		expect( screen.queryByRole( 'button', { name: /Show image/ } ) ).not.toBeInTheDocument();
	} );

	it( 'should show the published date and the Elementor version', () => {
		// Act.
		renderPage( { added_at: '2027-01-10', required_version: '4.6.0' } );

		// Assert.
		expect( screen.getByRole( 'definition', { name: 'Published' } ) ).toHaveTextContent( 'January 10, 2027' );
		expect( screen.getByRole( 'definition', { name: 'Elementor version' } ) ).toHaveTextContent( '4.6 or newer' );
		expect( screen.queryByText( 'Requires Elementor 4.6' ) ).not.toBeInTheDocument();
	} );

	it( 'should leave out a published date that is not valid', () => {
		// Act.
		renderPage( { added_at: '' } );

		// Assert.
		expect( screen.queryByText( 'Published' ) ).not.toBeInTheDocument();
	} );
} );
