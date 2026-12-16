import apiFetch from '@wordpress/api-fetch';

import { saveAngieConsent } from '../save-angie-consent';

jest.mock( '@wordpress/api-fetch', () => jest.fn( () => Promise.resolve() ) );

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

	it( 'skips the site-consent route when saveSiteConsent is false', async () => {
		// Arrange
		const editorAngie = { hasConsent: false };
		( window as Window & { elementorEditorAngie?: { hasConsent?: boolean } } ).elementorEditorAngie = editorAngie;

		// Act
		await saveAngieConsent( { saveSiteConsent: false } );

		// Assert
		expect( apiFetch ).not.toHaveBeenCalledWith(
			expect.objectContaining( { path: '/elementor/v1/ai/site-consent' } )
		);
		expect( apiFetch ).toHaveBeenCalledWith( {
			path: '/elementor/v1/ai/consent',
			method: 'POST',
		} );
		expect( editorAngie.hasConsent ).toBe( false );
	} );
} );
