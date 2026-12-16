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

	it( 'disables Continue until the terms are agreed to', () => {
		// Act
		renderWithTheme( <AngieConsentPanel onConsented={ onConsented } /> );

		// Assert
		expect( screen.getByRole( 'button', { name: /^Continue$/i } ) ).toBeDisabled();

		fireEvent.click( screen.getByRole( 'checkbox' ) );

		expect( screen.getByRole( 'button', { name: /^Continue$/i } ) ).toBeEnabled();
	} );

	it( 'saves the consent and notifies the consumer when Continue is clicked', async () => {
		// Arrange
		renderWithTheme( <AngieConsentPanel onConsented={ onConsented } /> );
		fireEvent.click( screen.getByRole( 'checkbox' ) );

		// Act
		fireEvent.click( screen.getByRole( 'button', { name: /^Continue$/i } ) );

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

	it( 'keeps the panel open and shows an error when saving the consent fails', async () => {
		// Arrange
		mockApiFetch.mockRejectedValue( new Error( 'failed' ) );
		renderWithTheme( <AngieConsentPanel onConsented={ onConsented } /> );
		fireEvent.click( screen.getByRole( 'checkbox' ) );

		// Act
		fireEvent.click( screen.getByRole( 'button', { name: /^Continue$/i } ) );

		// Assert
		await waitFor( () => {
			expect( onConsented ).not.toHaveBeenCalled();
			expect( screen.getByRole( 'alert' ) ).toHaveTextContent( 'Something went wrong. Please try again.' );
		} );
	} );
} );
