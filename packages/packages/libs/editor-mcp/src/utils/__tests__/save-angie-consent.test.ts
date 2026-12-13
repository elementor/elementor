import apiFetch from '@wordpress/api-fetch';

import { saveAngieConsent } from '../save-angie-consent';

jest.mock( '@wordpress/api-fetch', () => jest.fn( () => Promise.resolve() ) );

describe( 'saveAngieConsent', () => {
	beforeEach( () => {
		jest.clearAllMocks();
	} );

	it( 'posts to the AI site consent REST route', async () => {
		// Arrange
		// Act
		await saveAngieConsent();

		// Assert
		expect( apiFetch ).toHaveBeenCalledWith( {
			path: '/elementor/v1/ai/site-consent',
			method: 'POST',
		} );
	} );
} );
