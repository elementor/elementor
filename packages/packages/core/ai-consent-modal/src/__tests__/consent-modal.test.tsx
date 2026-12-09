import * as React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { ConsentModal } from '../consent-modal';

const mockApiFetch = jest.fn();

jest.mock( '@wordpress/api-fetch', () => jest.fn( ( ...args: unknown[] ) => mockApiFetch( ...args ) ) );

describe( 'ConsentModal', () => {
	const defaultProps = {
		open: true,
		title: 'Pages, layouts, widgets and more',
		description: 'Ask AI to build pages, layouts, widgets, and more directly in Elementor.',
		onClose: jest.fn(),
		onConsented: jest.fn(),
	};

	beforeEach( () => {
		jest.clearAllMocks();
		mockApiFetch.mockResolvedValue( {} );
	} );

	it( 'disables Continue until the terms are agreed to', () => {
		// Act
		render( <ConsentModal { ...defaultProps } /> );

		// Assert
		expect( screen.getByRole( 'button', { name: /^Continue$/i } ) ).toBeDisabled();

		fireEvent.click( screen.getByRole( 'checkbox' ) );

		expect( screen.getByRole( 'button', { name: /^Continue$/i } ) ).toBeEnabled();
	} );

	it( 'saves the consent and notifies the consumer when Continue is clicked', async () => {
		// Arrange
		render( <ConsentModal { ...defaultProps } /> );
		fireEvent.click( screen.getByRole( 'checkbox' ) );

		// Act
		fireEvent.click( screen.getByRole( 'button', { name: /^Continue$/i } ) );

		// Assert
		await waitFor( () => {
			expect( mockApiFetch ).toHaveBeenCalledWith( {
				path: '/elementor/v1/ai/site-consent',
				method: 'POST',
			} );
			expect( defaultProps.onConsented ).toHaveBeenCalledTimes( 1 );
		} );
		expect( mockApiFetch ).toHaveBeenCalledWith( {
			path: '/elementor/v1/ai/consent',
			method: 'POST',
		} );
	} );

	it( 'keeps the modal open and shows an error when saving the consent fails', async () => {
		// Arrange
		mockApiFetch.mockRejectedValue( new Error( 'failed' ) );
		render( <ConsentModal { ...defaultProps } /> );
		fireEvent.click( screen.getByRole( 'checkbox' ) );

		// Act
		fireEvent.click( screen.getByRole( 'button', { name: /^Continue$/i } ) );

		// Assert
		await waitFor( () => {
			expect( defaultProps.onConsented ).not.toHaveBeenCalled();
			expect( screen.getByRole( 'dialog' ) ).toBeInTheDocument();
			expect( screen.getByRole( 'alert' ) ).toHaveTextContent( 'Something went wrong. Please try again.' );
		} );
	} );

	it( 'only posts user consent when canSaveSiteConsent is false', async () => {
		// Arrange
		render( <ConsentModal { ...defaultProps } canSaveSiteConsent={ false } /> );
		fireEvent.click( screen.getByRole( 'checkbox' ) );

		// Act
		fireEvent.click( screen.getByRole( 'button', { name: /^Continue$/i } ) );

		// Assert
		await waitFor( () => {
			expect( defaultProps.onConsented ).toHaveBeenCalledTimes( 1 );
		} );
		expect( mockApiFetch ).toHaveBeenCalledTimes( 1 );
		expect( mockApiFetch ).toHaveBeenCalledWith( {
			path: '/elementor/v1/ai/consent',
			method: 'POST',
		} );
	} );

	it( 'does not render when it is closed', () => {
		// Act
		render( <ConsentModal { ...defaultProps } open={ false } /> );

		// Assert
		expect( screen.queryByRole( 'dialog' ) ).not.toBeInTheDocument();
	} );
} );
