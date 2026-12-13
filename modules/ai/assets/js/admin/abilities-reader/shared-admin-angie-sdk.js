import { AngieMcpSdk } from '@elementor-external/angie-sdk';

export const ADMIN_PAGES_ANGIE_APP_ID = 'elementor-admin-pages';
export const SHARED_ANGIE_INSTANCE_ID = 'elementor-ai-sidebar';
export const SHARED_SDK_STATE_KEY = 'elementorAdminPagesAngie';

export const getAdminAngieSdkState = () => {
	window[ SHARED_SDK_STATE_KEY ] ??= { bootPromise: null, isBooted: false, sdk: null };

	return window[ SHARED_SDK_STATE_KEY ];
};

export const ensureAdminAngieSdk = () => {
	const state = getAdminAngieSdkState();

	if ( ! state.sdk ) {
		state.sdk = new AngieMcpSdk( { appId: ADMIN_PAGES_ANGIE_APP_ID } );
	}

	return state.sdk;
};
