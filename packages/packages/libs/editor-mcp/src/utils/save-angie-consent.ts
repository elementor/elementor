import apiFetch from '@wordpress/api-fetch';

type WindowWithEditorAngie = Window & {
	elementorEditorAngie?: {
		hasConsent?: boolean;
	};
};

type SaveAngieConsentOptions = {
	saveSiteConsent?: boolean;
};

// Deprecated BC shim: the canonical `saveAngieConsent` moved to `@elementor/ai-consent` in 4.5.0,
// but `elementorV2.editorMcp.saveAngieConsent` has been a public global since 4.2.0. This copy is kept
// so third-party code calling the global keeps working; prefer `@elementor/ai-consent` going forward.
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
