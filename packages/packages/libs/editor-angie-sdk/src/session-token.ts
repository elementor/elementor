import { type AngieSessionInfo, setAngieSessionInfo } from './session-info';

const SESSION_TOKEN_PATH = 'elementor/v1/angie/session-token';

type SessionTokenResponse = AngieSessionInfo & { token: string };

type PostSessionToken = ( path: string, data: { app_id: string } ) => Promise< SessionTokenResponse >;

// TODO (Editor team): decide the UX for each failure. The WP route returns
// `{ code, message, data: { status, reason } }`; read it from `error.response.data`.
// - 401 `elementor_angie_not_connected`: the site isn't connected to Elementor. Show "Connect your account".
// - 403 reason `angie_subscription_required`: the user has no Angie subscription. Show "Get Angie" / upgrade.
// - 403 reason is a quota code (e.g. `quota_reached_trail`): no credits left. Show "Buy credits" / upgrade.
// - 400 reason `unknown_app`: this App ID isn't configured in the exchange service (our config bug).
// - 400 reason `invalid_connect_data`: Connect rejected the site's credentials. Suggest reconnecting.
// - 429: too many requests. Ask to try again later.
// - 502 / 503: the exchange or upstream is down or not configured. Ask to try again later.
// A rejection reaches the Angie iframe, which shows its own neutral "Angie isn't available right now" notice.
export const fetchAngieSessionToken = async ( appId: string, post: PostSessionToken ): Promise< string > => {
	const { token, user, credits } = await post( SESSION_TOKEN_PATH, { app_id: appId } );

	setAngieSessionInfo( { user, credits } );

	return token;
};
