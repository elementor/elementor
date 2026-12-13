jest.mock( '@wordpress/api-fetch', () => jest.fn() );

import apiFetch from '@wordpress/api-fetch';

import { saveAngieConsent } from '../save-angie-consent';

describe( 'saveAngieConsent', () => {
	beforeEach( () => {
		jest.clearAllMocks();
	} );

	afterEach( () => {
		delete ( window as Window & { elementorEditorAngie?: { hasConsent?: boolean } } ).elementorEditorAngie;
	} );

	it( 'posts to both site consent and user consent REST routes and updates editor config', async () => {
		// Arrange
		const editorAngie = { hasConsent: false };
		( window as Window & { elementorEditorAngie?: { hasConsent?: boolean } } ).elementorEditorAngie = editorAngie;

		// Act
		await saveAngieConsent();

		// Assert
		expect( apiFetch ).toHaveBeenCalledWith( {
			path: '/elementor/v1/ai/site-consent',
			method: 'POST',
		} );
		expect( apiFetch ).toHaveBeenCalledWith( {
			path: '/elementor/v1/ai/consent',
			method: 'POST',
		} );
		expect( editorAngie.hasConsent ).toBe( true );
	} );

	it( 'only posts to user consent REST route when saveSiteConsent is false', async () => {
		// Arrange
		const editorAngie = { hasConsent: false };
		( window as Window & { elementorEditorAngie?: { hasConsent?: boolean } } ).elementorEditorAngie = editorAngie;

		// Act
		await saveAngieConsent( { saveSiteConsent: false } );

		// Assert
		expect( apiFetch ).toHaveBeenCalledTimes( 1 );
		expect( apiFetch ).toHaveBeenCalledWith( {
			path: '/elementor/v1/ai/consent',
			method: 'POST',
		} );
		expect( apiFetch ).not.toHaveBeenCalledWith(
			expect.objectContaining( { path: '/elementor/v1/ai/site-consent' } )
		);
		expect( editorAngie.hasConsent ).toBe( false );
	} );
} );
