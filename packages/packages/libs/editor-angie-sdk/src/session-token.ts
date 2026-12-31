import { type AngieSessionInfo, setAngieSessionInfo } from './session-info';
import { type AngieSessionRefusal, clearAngieSessionRefusal, setAngieSessionRefusal } from './session-refusal';

const SESSION_TOKEN_PATH = 'elementor/v1/angie/session-token';

type SessionTokenResponse = AngieSessionInfo & { token: string };

type PostSessionToken = ( path: string, data: { app_id: string } ) => Promise< SessionTokenResponse >;

type SessionTokenError = { response?: { status?: number; data?: { code?: string; data?: { reason?: string } } } };

const getRefusal = ( { response }: SessionTokenError ): AngieSessionRefusal | null => {
	const reason = response?.data?.data?.reason;

	switch ( response?.status ) {
		case 401:
			return response.data?.code === 'elementor_angie_not_connected' ? 'not-connected' : null;
		case 403:
			if ( reason === 'angie_subscription_required' ) {
				return 'subscription-required';
			}

			return reason === 'quota_reached_trial' || reason === 'quota_reached_subscription'
				? 'out-of-credits'
				: null;
		case 400:
			if ( reason === 'invalid_connect_data' ) {
				return 'reconnect';
			}

			return reason === 'unknown_app' ? 'unavailable' : null;
		case 429:
		case 502:
		case 503:
			return 'unavailable';
		default:
			return null;
	}
};

export const fetchAngieSessionToken = async ( appId: string, post: PostSessionToken ): Promise< string > => {
	let response: SessionTokenResponse;

	try {
		response = await post( SESSION_TOKEN_PATH, { app_id: appId } );
	} catch ( error ) {
		const refusal = getRefusal( error as SessionTokenError );

		if ( refusal ) {
			setAngieSessionRefusal( refusal );
		}

		throw error;
	}

	const { token, user, credits } = response;

	clearAngieSessionRefusal();
	setAngieSessionInfo( { user, credits } );

	return token;
};
