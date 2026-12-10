import apiFetch from '@wordpress/api-fetch';

export const saveAngieConsent = async (): Promise< void > => {
	await apiFetch( {
		path: '/elementor/v1/ai/site-consent',
		method: 'POST',
	} );
};
