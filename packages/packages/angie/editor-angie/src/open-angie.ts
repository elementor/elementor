import type {
	OpenAngieCommonProperties,
	OpenAngiePluginProperties,
	OpenAngieRequest,
	OpenAngieSdkProperties,
} from '@elementor/editor-mcp';

import { bootAngieSdk, EDITOR_ANGIE_APP_ID } from './boot-angie-sdk';
import { getAngieState } from './is-angie-enabled';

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

const openSdkAngie = async ( request: OpenAngieRequest ): Promise< void > => {
	openPanel();

	const sdk = await bootAngieSdk();

	// `loadSidebarV2()` only finishes the iframe boot. Wait for the SDK readiness ping too,
	// or the first `triggerAngie()` during startup throws "Angie is not ready".
	await sdk.waitForReady();

	await sdk.triggerAngie( {
		prompt: request.prompt,
		context: request.sdk?.context ?? { source: EDITOR_ANGIE_APP_ID },
		options: request.sdk?.options,
	} );
};

export const openAngie = async ( request: OpenAngieRequest ): Promise< void > => {
	if ( window.elementorEditorAngie?.isBlockedBySite || window.elementorEditorAngie?.isUserDisabled ) {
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
