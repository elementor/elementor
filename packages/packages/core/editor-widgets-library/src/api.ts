import { type HttpResponse, httpService } from '@elementor/http-client';

import { type LibraryWidget } from './types';

const BASE_URL = 'elementor/v1/widgets-library';
const CONSENT_URL = `${ BASE_URL }/consent`;

export const apiClient = {
	getWidgets: () =>
		httpService()
			.get< HttpResponse< LibraryWidget[] > >( BASE_URL )
			.then( ( res ) => res.data.data ),
	retryGetWidgets: () =>
		httpService()
			.get< HttpResponse< LibraryWidget[] > >( BASE_URL, { params: { retry: true } } )
			.then( ( res ) => res.data.data ),
	giveConsent: () => httpService().post( CONSENT_URL ),
};
