import { EDITOR_ANGIE_APP_ID } from '@elementor/editor-angie-sdk';
import { httpService } from '@elementor/http-client';

const SESSION_TOKEN_URL = 'elementor/v1/angie/session-token';

type SessionTokenResponse = {
	expiresAt: string;
	token: string;
};

export const isSessionAuthEnabled = (): boolean => window.elementorEditorAngie?.isSessionAuthEnabled === true;

export const fetchSessionToken = async (): Promise< string | null > => {
	try {
		const { data } = await httpService().post< SessionTokenResponse >( SESSION_TOKEN_URL, {
			app_id: EDITOR_ANGIE_APP_ID,
		} );

		return data.token;
	} catch ( error ) {
		// TODO (Editor team): decide the UX for each failure. The WP route returns
		// `{ code, message, data: { status, reason } }`; read it from `error.response.data`.
		// - 401 `elementor_angie_not_connected`: the site isn't connected to Elementor. Show "Connect your account".
		// - 403 reason `angie_subscription_required`: the user has no Angie subscription. Show "Get Angie" / upgrade.
		// - 403 reason is a quota code (e.g. `quota_reached_trail`): no credits left. Show "Buy credits" / upgrade.
		// - 400 reason `unknown_app`: this App ID isn't configured in the exchange service (our config bug).
		// - 400 reason `invalid_connect_data`: Connect rejected the site's credentials. Suggest reconnecting.
		// - 429: too many requests. Ask to try again later.
		// - 502 / 503: the exchange or upstream is down or not configured. Ask to try again later.
		// If this rejects instead of returning, Angie shows its own neutral "Angie isn't available right now" notice.
		// eslint-disable-next-line no-console
		console.error( error );
		return null;
	}
};
