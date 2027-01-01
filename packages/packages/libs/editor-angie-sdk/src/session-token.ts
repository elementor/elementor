import { type AngieSessionInfo, setAngieSessionInfo } from './session-info';

const SESSION_TOKEN_PATH = 'elementor/v1/angie/session-token';

type SessionTokenResponse = AngieSessionInfo & { token: string | null };

type PostSessionToken = ( path: string, data: { app_id: string } ) => Promise< SessionTokenResponse >;

export const fetchAngieSessionToken = async ( appId: string, post: PostSessionToken ): Promise< string | null > => {
	const { token, user, credits } = await post( SESSION_TOKEN_PATH, { app_id: appId } );

	setAngieSessionInfo( { user, credits } );

	return token;
};
