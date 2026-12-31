import { createMockHttpResponse } from 'test-utils';
import { httpService } from '@elementor/http-client';

import { type LibraryWidget } from '../types';

export function mockLibraryRequest() {
	const get = jest.fn();
	const post = jest.fn();

	jest.mocked( httpService ).mockReturnValue( { get, post } as never );

	return {
		get,
		post,
		resolveWith: ( widgets: LibraryWidget[] ) =>
			get.mockResolvedValueOnce( createMockHttpResponse( { data: widgets, meta: {} } ) ),
		requireConsent: () =>
			get.mockRejectedValueOnce( {
				response: { status: 403, data: { code: 'widgets_library_consent_required' } },
			} ),
		reject: () => get.mockRejectedValueOnce( new Error( 'Request failed with status code 503' ) ),
	};
}
