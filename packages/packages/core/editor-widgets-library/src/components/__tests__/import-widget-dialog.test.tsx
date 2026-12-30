import * as React from 'react';
import { useCurrentUserCapabilities } from '@elementor/editor-current-user';
import { fireEvent, render, screen } from '@testing-library/react';

import { createLibraryWidget } from '../../__tests__/create-library-widget';
import { type LibraryWidget } from '../../types';
import { ImportWidgetDialog } from '../import-widget-dialog';

jest.mock( '@elementor/editor-current-user', () => ( { useCurrentUserCapabilities: jest.fn() } ) );

const FINDER_OPEN_PANEL_EVENT = 'elementor/finder/open-panel';

const mockCapabilities = ( capabilities: string[] | undefined ) =>
	jest.mocked( useCurrentUserCapabilities ).mockReturnValue( {
		canUser: jest.fn(),
		isAdmin: Boolean( capabilities?.includes( 'manage_options' ) ),
		capabilities,
	} );

const mockDescriptionHeight = ( height: number ) =>
	jest.spyOn( HTMLElement.prototype, 'scrollHeight', 'get' ).mockReturnValue( height );

const renderDialog = ( overrides: Partial< LibraryWidget > = {} ) => {
	const onClose = jest.fn();

	render( <ImportWidgetDialog widget={ createLibraryWidget( overrides ) } onClose={ onClose } /> );

	return { onClose };
};

const getImportButton = () => screen.getByRole( 'button', { name: 'Import to site' } );

describe( 'ImportWidgetDialog', () => {
	beforeEach( () => {
		mockCapabilities( [ 'manage_options' ] );
	} );

	afterEach( () => {
		jest.restoreAllMocks();
	} );

	it( 'should explain the single step before the import', () => {
		// Act.
		renderDialog();

		// Assert.
		expect( screen.getByText( 'Widget saved to My widgets' ) ).toBeInTheDocument();
		expect( screen.queryByRole( 'button', { name: 'Show in My widgets' } ) ).not.toBeInTheDocument();
	} );

	it( 'should offer to show the widget in My widgets after the import', () => {
		// Arrange.
		const { onClose } = renderDialog();
		const onOpenPanel = jest.fn();
		window.addEventListener( FINDER_OPEN_PANEL_EVENT, onOpenPanel );

		// Act.
		fireEvent.click( getImportButton() );
		fireEvent.click( screen.getByRole( 'button', { name: 'Show in My widgets' } ) );
		window.removeEventListener( FINDER_OPEN_PANEL_EVENT, onOpenPanel );

		// Assert.
		expect( onOpenPanel ).toHaveBeenCalledWith( expect.objectContaining( { detail: { panel: 'my-widgets' } } ) );
		expect( onClose ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'should let only admins import', async () => {
		// Arrange.
		mockCapabilities( [ 'edit_posts' ] );

		// Act.
		renderDialog();

		// Assert.
		expect( getImportButton() ).toBeDisabled();

		// Act.
		fireEvent.mouseOver( getImportButton() );

		// Assert.
		expect( await screen.findByRole( 'tooltip' ) ).toHaveTextContent( 'Only admins can import widgets' );
	} );

	it( 'should not block the import while the user is loading', () => {
		// Arrange.
		mockCapabilities( undefined );

		// Act.
		renderDialog();

		// Assert.
		expect( getImportButton() ).toBeEnabled();
	} );

	it( 'should switch the image with the thumbnails', () => {
		// Arrange.
		renderDialog( { images: [ 'https://example.com/1.webp', 'https://example.com/2.webp' ] } );

		// Act.
		fireEvent.click( screen.getByRole( 'button', { name: 'Show image 2 of 2' } ) );

		// Assert.
		expect( screen.getByRole( 'img', { name: 'Pricing card, image 2 of 2' } ) ).toHaveAttribute(
			'src',
			'https://example.com/2.webp'
		);
	} );

	it( 'should expand and collapse a long description', () => {
		// Arrange.
		mockDescriptionHeight( 200 );
		renderDialog();

		// Act.
		fireEvent.click( screen.getByRole( 'button', { name: 'Show more' } ) );

		// Assert.
		expect( screen.getByRole( 'button', { name: 'Show less' } ) ).toHaveAttribute( 'aria-expanded', 'true' );

		// Act.
		fireEvent.click( screen.getByRole( 'button', { name: 'Show less' } ) );

		// Assert.
		expect( screen.getByRole( 'button', { name: 'Show more' } ) ).toHaveAttribute( 'aria-expanded', 'false' );
	} );

	it( 'should not offer to expand a description that fits', () => {
		// Act.
		renderDialog();

		// Assert.
		expect( screen.queryByRole( 'button', { name: 'Show more' } ) ).not.toBeInTheDocument();
	} );
} );
