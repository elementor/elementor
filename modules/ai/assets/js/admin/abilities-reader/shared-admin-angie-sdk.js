import { fetchAngieSessionToken } from '@elementor/editor-angie-sdk';
import { AngieMcpSdk } from '@elementor-external/angie-sdk';
import apiFetch from '@wordpress/api-fetch';

export const ADMIN_PAGES_ANGIE_APP_ID = 'elementor-admin-pages';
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

export const fetchAdminSessionToken = () => fetchAngieSessionToken(
	ADMIN_PAGES_ANGIE_APP_ID,
	( path, data ) => apiFetch( { path: `/${ path }`, method: 'POST', data } ),
);
