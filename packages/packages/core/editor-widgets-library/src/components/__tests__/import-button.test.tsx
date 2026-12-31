import * as React from 'react';
import { useCurrentUserCapabilities } from '@elementor/editor-current-user';
import { fireEvent, render, screen } from '@testing-library/react';

import { type ImportStatus } from '../../types';
import { ImportButton } from '../import-button';

jest.mock( '@elementor/editor-current-user', () => ( { useCurrentUserCapabilities: jest.fn() } ) );

const mockCapabilities = ( capabilities: string[] | undefined ) =>
	jest.mocked( useCurrentUserCapabilities ).mockReturnValue( {
		canUser: jest.fn(),
		isAdmin: Boolean( capabilities?.includes( 'manage_options' ) ),
		capabilities,
	} );

const renderButton = ( status: ImportStatus = 'idle' ) => {
	const onClick = jest.fn();

	render( <ImportButton status={ status } onClick={ onClick } /> );

	return { onClick };
};

describe( 'ImportButton', () => {
	beforeEach( () => {
		mockCapabilities( [ 'manage_options' ] );
	} );

	it( 'should import on click', () => {
		// Arrange.
		const { onClick } = renderButton();

		// Act.
		fireEvent.click( screen.getByRole( 'button', { name: 'Import to site' } ) );

		// Assert.
		expect( onClick ).toHaveBeenCalledTimes( 1 );
	} );

	it.each( [
		{ status: 'importing', name: 'Importing' },
		{ status: 'imported', name: 'Imported' },
	] as const )( 'should keep the focus but ignore clicks when $status', ( { status, name } ) => {
		// Arrange.
		const { onClick } = renderButton( status );
		const button = screen.getByRole( 'button', { name } );

		// Act.
		button.focus();
		fireEvent.click( button );

		// Assert.
		expect( button ).toHaveFocus();
		expect( button ).toHaveAttribute( 'aria-disabled', 'true' );
		expect( onClick ).not.toHaveBeenCalled();
	} );

	it( 'should let only admins import', async () => {
		// Arrange.
		mockCapabilities( [ 'edit_posts' ] );

		// Act.
		renderButton();

		// Assert.
		const button = screen.getByRole( 'button', { name: 'Import to site' } );
		expect( button ).toBeDisabled();

		// Act.
		fireEvent.mouseOver( button );

		// Assert.
		expect( await screen.findByRole( 'tooltip' ) ).toHaveTextContent( 'Only admins can import widgets' );
	} );

	it( 'should not block the import while the user is loading', () => {
		// Arrange.
		mockCapabilities( undefined );

		// Act.
		renderButton();

		// Assert.
		expect( screen.getByRole( 'button', { name: 'Import to site' } ) ).toBeEnabled();
	} );
} );
