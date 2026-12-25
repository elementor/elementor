import { AngieMcpSdk } from '@elementor-external/angie-sdk';

export const EDITOR_ANGIE_APP_ID = 'elementor-editor-core';

// Mirrored by `SHARED_ANGIE_INSTANCE_ID` in modules/ai/assets/js/admin/abilities-reader/shared-admin-angie-sdk.js.
// The admin bundle cannot import this package, so the two copies are tied together by
// `packages/packages/angie/editor-angie/src/__tests__/angie-shared-config.test.ts` instead of a shared module.
export const SHARED_ANGIE_INSTANCE_ID = 'elementor-ai-sidebar';

let sdk: AngieMcpSdk | undefined;

class RetriableAngieSDK extends AngieMcpSdk {
	public async waitForReady(): Promise< void > {
		let retryCount = 3;
		while ( retryCount > 0 ) {
			try {
				await super.waitForReady();
				return;
			} catch {
				retryCount--;
				await sleep();
			}
		}
		return new Promise( () => {} ); // never resolves
	}
}

const sleep = ( ms = 10_000 ) =>
	new Promise( ( resolve ) => {
		setTimeout( resolve, ms );
	} );

const isMcpDisabled = () =>
	// @ts-ignore - QUnit fails this
	!! ( globalThis as Record< string, unknown > ).__ELEMENTOR_MCP_DISABLED__;

export const getAngieSdk = (): AngieMcpSdk => {
	if ( isMcpDisabled() ) {
		return {} as unknown as AngieMcpSdk;
	}

	sdk ??= new RetriableAngieSDK( { appId: EDITOR_ANGIE_APP_ID } );

	return sdk;
};

export const resetAngieSdkForTests = () => {
	sdk = undefined;
};
