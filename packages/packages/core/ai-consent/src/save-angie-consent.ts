import apiFetch from '@wordpress/api-fetch';

type WindowWithEditorAngie = Window & {
	elementorEditorAngie?: {
		hasConsent?: boolean;
	};
};

type SaveAngieConsentOptions = {
	saveSiteConsent?: boolean;
};

export const saveAngieConsent = async ( { saveSiteConsent = true }: SaveAngieConsentOptions = {} ): Promise< void > => {
	const requests = [
		apiFetch( {
			path: '/elementor/v1/ai/consent',
			method: 'POST',
		} ),
	];

	if ( saveSiteConsent ) {
		requests.unshift(
			apiFetch( {
				path: '/elementor/v1/ai/site-consent',
				method: 'POST',
			} )
		);
	}

	await Promise.all( requests );

	if ( ! saveSiteConsent ) {
		return;
	}

	const editorAngie = ( window as WindowWithEditorAngie ).elementorEditorAngie;

	if ( editorAngie ) {
		editorAngie.hasConsent = true;
	}
};
