'use strict';

const SCRIPT_ID_INTERACTIONS_CONFIG = 'elementor-interactions-config';

export function getInteractionsConfig() {
	const configElement = document.getElementById( SCRIPT_ID_INTERACTIONS_CONFIG );

	if ( configElement?.textContent ) {
		try {
			return JSON.parse( configElement.textContent );
		} catch {}
	}

	return window.ElementorInteractionsConfig ?? {};
}
