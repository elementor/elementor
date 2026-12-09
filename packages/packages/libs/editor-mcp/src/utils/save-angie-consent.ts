import apiFetch from '@wordpress/api-fetch';

type WindowWithEditorAngie = Window & {
	elementorEditorAngie?: {
		hasConsent?: boolean;
	};
};

export const saveAngieConsent = async (): Promise< void > => {
	await Promise.all( [
		apiFetch( {
			path: '/elementor/v1/ai/site-consent',
			method: 'POST',
		} ),
		apiFetch( {
			path: '/elementor/v1/ai/consent',
			method: 'POST',
		} ),
	] );

	const editorAngie = ( window as WindowWithEditorAngie ).elementorEditorAngie;

	if ( editorAngie ) {
		editorAngie.hasConsent = true;
	}
};
