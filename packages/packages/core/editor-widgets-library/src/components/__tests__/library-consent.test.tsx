import * as React from 'react';
import { renderWithQuery } from 'test-utils';
import { fireEvent, screen, waitFor } from '@testing-library/react';

import { createLibraryWidget } from '../../__tests__/create-library-widget';
import { mockLibraryRequest } from '../../__tests__/mock-library-request';
import { LibraryContent } from '../library-content';

jest.mock( '@elementor/editor-current-user', () => ( {
	useCurrentUserCapabilities: () => ( { isAdmin: true, capabilities: [ 'manage_options' ] } ),
} ) );

const findAgreeButton = () => screen.findByRole( 'button', { name: 'Agree and continue' } );

describe( 'LibraryConsent', () => {
	it( 'should ask for consent instead of showing the library', async () => {
		// Arrange.
		mockLibraryRequest().requireConsent();

		// Act.
		renderWithQuery( <LibraryContent /> );

		// Assert.
		expect( await findAgreeButton() ).toBeInTheDocument();
		expect( screen.getByText( 'Load widgets from Elementor' ) ).toBeInTheDocument();
		expect( screen.queryByRole( 'img' ) ).not.toBeInTheDocument();
		expect( screen.queryByRole( 'button', { name: 'Try again' } ) ).not.toBeInTheDocument();
	} );

	it( 'should save the consent and load the widgets', async () => {
		// Arrange.
		const { get, post, requireConsent, resolveWith } = mockLibraryRequest();
		requireConsent();
		resolveWith( [ createLibraryWidget() ] );
		post.mockResolvedValueOnce( {} );
		renderWithQuery( <LibraryContent /> );

		// Act.
		fireEvent.click( await findAgreeButton() );

		// Assert.
		expect( await screen.findByRole( 'button', { name: 'Pricing card' } ) ).toBeInTheDocument();
		expect( post ).toHaveBeenCalledWith( 'elementor/v1/widgets-library/consent' );
		expect( get ).toHaveBeenLastCalledWith( 'elementor/v1/widgets-library' );
	} );

	it( 'should block the button while the consent is being saved', async () => {
		// Arrange.
		const { get, post, requireConsent } = mockLibraryRequest();
		requireConsent();
		post.mockReturnValueOnce( new Promise( () => {} ) );
		renderWithQuery( <LibraryContent /> );

		// Act.
		fireEvent.click( await findAgreeButton() );

		// Assert.
		await waitFor( () => expect( screen.getByRole( 'button' ) ).toBeDisabled() );
		expect( get ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'should let the user try again when saving the consent fails', async () => {
		// Arrange.
		const { get, post, requireConsent } = mockLibraryRequest();
		requireConsent();
		post.mockRejectedValueOnce( new Error( 'Request failed with status code 500' ) );
		renderWithQuery( <LibraryContent /> );

		// Act.
		fireEvent.click( await findAgreeButton() );

		// Assert.
		expect( await screen.findByRole( 'alert' ) ).toHaveTextContent( 'Your choice could not be saved. Try again.' );
		expect( await findAgreeButton() ).toBeEnabled();
		expect( get ).toHaveBeenCalledTimes( 1 );
	} );
} );
