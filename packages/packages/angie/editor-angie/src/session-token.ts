import { type AngieSessionInfo, EDITOR_ANGIE_APP_ID, fetchAngieSessionToken } from '@elementor/editor-angie-sdk';
import { httpService } from '@elementor/http-client';

export const fetchSessionToken = (): Promise< string > =>
	fetchAngieSessionToken( EDITOR_ANGIE_APP_ID, async ( path, data ) => {
		const { data: response } = await httpService().post< AngieSessionInfo & { token: string } >( path, data );

		return response;
	} );
