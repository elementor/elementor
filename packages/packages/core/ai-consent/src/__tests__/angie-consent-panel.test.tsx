import * as React from 'react';
import { renderWithTheme } from 'test-utils';
import { fireEvent, screen, waitFor } from '@testing-library/react';

import { AngieConsentPanel } from '../angie-consent-panel';

const mockApiFetch = jest.fn();

jest.mock( '@wordpress/api-fetch', () => jest.fn( ( ...args: unknown[] ) => mockApiFetch( ...args ) ) );

describe( 'AngieConsentPanel', () => {
	const onConsented = jest.fn();

	beforeEach( () => {
		jest.clearAllMocks();
		mockApiFetch.mockResolvedValue( {} );
	} );

	it( 'introduces the AI assistant without the Angie name or a New chat button', () => {
		// Act
		renderWithTheme( <AngieConsentPanel onConsented={ onConsented } /> );

		// Assert
		expect( screen.getByRole( 'heading', { name: 'Meet your AI assistant' } ) ).toBeInTheDocument();
		expect( screen.getByRole( 'checkbox', { name: 'I agree to the Terms & Privacy Policy' } ) ).toBeInTheDocument();
		expect( screen.queryByText( /Angie/ ) ).not.toBeInTheDocument();
		expect( screen.queryByRole( 'button', { name: 'New chat' } ) ).not.toBeInTheDocument();
	} );

	it( 'disables Start chat until the terms are agreed to', () => {
		// Act
		renderWithTheme( <AngieConsentPanel onConsented={ onConsented } /> );

		// Assert
		expect( screen.getByRole( 'button', { name: /^Start chat$/i } ) ).toBeDisabled();

		fireEvent.click( screen.getByRole( 'checkbox' ) );

		expect( screen.getByRole( 'button', { name: /^Start chat$/i } ) ).toBeEnabled();
	} );

	it( 'saves the consent and notifies the consumer when Start chat is clicked', async () => {
		// Arrange
		renderWithTheme( <AngieConsentPanel onConsented={ onConsented } /> );
		fireEvent.click( screen.getByRole( 'checkbox' ) );

		// Act
		fireEvent.click( screen.getByRole( 'button', { name: /^Start chat$/i } ) );

		// Assert
		await waitFor( () => {
			expect( mockApiFetch ).toHaveBeenCalledWith( {
				path: '/elementor/v1/ai/site-consent',
				method: 'POST',
			} );
			expect( onConsented ).toHaveBeenCalledTimes( 1 );
		} );
		expect( mockApiFetch ).toHaveBeenCalledWith( {
			path: '/elementor/v1/ai/consent',
			method: 'POST',
		} );
	} );

	it( 'renders a Close button that calls onClose when onClose is provided', () => {
		// Arrange
		const onClose = jest.fn();
		renderWithTheme( <AngieConsentPanel onConsented={ onConsented } onClose={ onClose } /> );

		// Act
		fireEvent.click( screen.getByRole( 'button', { name: /^Close$/i } ) );

		// Assert
		expect( onClose ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'does not render a Close button when onClose is omitted', () => {
		// Arrange & Act
		renderWithTheme( <AngieConsentPanel onConsented={ onConsented } /> );

		// Assert
		expect( screen.queryByRole( 'button', { name: /^Close$/i } ) ).not.toBeInTheDocument();
	} );

	it( 'keeps the panel open and shows an error when saving the consent fails', async () => {
		// Arrange
		mockApiFetch.mockRejectedValue( new Error( 'failed' ) );
		renderWithTheme( <AngieConsentPanel onConsented={ onConsented } /> );
		fireEvent.click( screen.getByRole( 'checkbox' ) );

		// Act
		fireEvent.click( screen.getByRole( 'button', { name: /^Start chat$/i } ) );

		// Assert
		await waitFor( () => {
			expect( onConsented ).not.toHaveBeenCalled();
			expect( screen.getByRole( 'alert' ) ).toHaveTextContent( 'Something went wrong. Please try again.' );
		} );
	} );
} );
