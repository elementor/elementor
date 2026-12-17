'use strict';

const SCRIPT_ID = 'elementor-interactions-config';

let cachedConfig;

export function getInteractionsConfig() {
	if ( undefined !== cachedConfig ) {
		return cachedConfig;
	}

	const node = document.getElementById( SCRIPT_ID );

	if ( node?.textContent ) {
		try {
			cachedConfig = JSON.parse( node.textContent );

			return cachedConfig;
		} catch {}
	}

	return window.ElementorInteractionsConfig || {};
}

export function resetInteractionsConfigCache() {
	cachedConfig = undefined;
}
