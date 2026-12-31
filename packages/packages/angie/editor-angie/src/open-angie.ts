import type {
	OpenAngieCommonProperties,
	OpenAngiePluginProperties,
	OpenAngieRequest,
	OpenAngieSdkProperties,
} from '@elementor/editor-mcp';

import { bootAngieSdk, EDITOR_ANGIE_APP_ID } from './boot-angie-sdk';
import { getAngieState } from './is-angie-enabled';
import { openInstalledAngieSidebar } from './open-installed-angie';

export type { OpenAngieCommonProperties, OpenAngiePluginProperties, OpenAngieRequest, OpenAngieSdkProperties };

let openPanel = () => {};
let pendingConsentRequest: OpenAngieRequest | null = null;

export const consumePendingConsentRequest = (): OpenAngieRequest | null => {
	const request = pendingConsentRequest;
	pendingConsentRequest = null;

	return request;
};

export const clearPendingConsentRequest = (): void => {
	pendingConsentRequest = null;
};

export const resetPendingConsentRequestForTests = (): void => {
	pendingConsentRequest = null;
};

export const registerAngiePanelOpener = ( opener: () => void ) => {
	openPanel = opener;
};

export const resetAngiePanelOpenerForTests = () => {
	openPanel = () => {};
};

const sendRequestToPlugin = ( request: OpenAngieRequest ): void => {
	// The plugin cannot receive hidden context, so it gets the full text when the caller provides one.
	const prompt = request.plugin?.prompt || request.prompt;

	if ( ! prompt ) {
		return;
	}

	window.location.hash = `angie-prompt=${ encodeURIComponent( prompt ) }`;
};

const openSdkAngie = async ( request: OpenAngieRequest ): Promise< void > => {
	openPanel();

	const sdk = await bootAngieSdk();

	// `loadSidebarV2()` only finishes the iframe boot. Wait for the SDK readiness ping too,
	// or the first `triggerAngie()` during startup throws "Angie is not ready".
	await sdk.waitForReady();

	await sdk.triggerAngie( {
		prompt: request.prompt,
		// Only the source: Angie keeps `context` for every later message, so per-message data would go stale.
		context: { source: EDITOR_ANGIE_APP_ID },
		contextAttachment: request.sdk?.contextAttachment,
		options: request.sdk?.options,
	} );
};

/**
 * Opens Angie through one entry point.
 * The Angie plugin wins when it is active or its sidebar is already on the page.
 * Otherwise the Core SDK opens in the docked panel.
 *
 * @param request - Shared prompt, plus host-specific `sdk` or `plugin` fields.
 */
export const openAngie = async ( request: OpenAngieRequest ): Promise< void > => {
	if ( window.elementorEditorAngie?.isBlockedBySite || window.elementorEditorAngie?.isUserDisabled ) {
		return;
	}

	if ( openInstalledAngieSidebar() ) {
		sendRequestToPlugin( request );
		return;
	}

	if ( getAngieState() === 'hidden' ) {
		return;
	}

	if ( getAngieState() === 'promo' ) {
		if ( ! pendingConsentRequest ) {
			pendingConsentRequest = request;
		}
		openPanel();
		return;
	}

	if ( window.elementorEditorAngie?.isConnected === false ) {
		pendingConsentRequest = request;
		openPanel();
		return;
	}

	await openSdkAngie( request );
};
