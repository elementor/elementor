import { fetchAngieSessionToken, registerProfileMenuAbility } from '@elementor/editor-angie-sdk';
import { AngieMcpSdk } from '@elementor-external/angie-sdk';
import apiFetch from '@wordpress/api-fetch';

export const ADMIN_PAGES_ANGIE_APP_ID = 'elementor-admin-pages';

// Mirrored by `SHARED_ANGIE_INSTANCE_ID` in packages/packages/libs/editor-angie-sdk/src/get-sdk.ts.
// The admin bundle cannot import that package, so the two copies are tied together by
// `packages/packages/angie/editor-angie/src/__tests__/angie-shared-config.test.ts` instead of a shared module.
export const SHARED_ANGIE_INSTANCE_ID = 'elementor-ai-sidebar';
export const SHARED_SDK_STATE_KEY = 'elementorAdminPagesAngie';

// Mirrored by `getSharedAngieWidgetConfig` in packages/packages/angie/editor-angie/src/shared-widget-config.ts.
export const getSharedAngieWidgetConfig = () => ( {
	brandName: 'AI',
	localServers: { skipLoading: true },
	promptLibrary: { enabled: false },
	modeSwitcher: { default: 'agent', enabled: false },
	userProfileMenu: { enabled: true },
	feedback: { enabled: false },
	closeButton: 'close',
} );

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

export const registerAdminProfileMenuAbility = ( sdk ) =>
	registerProfileMenuAbility( sdk, { refreshSessionInfo: fetchAdminSessionToken } );
