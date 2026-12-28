import { createMockHttpResponse } from 'test-utils';
import { httpService } from '@elementor/http-client';

import { type LibraryWidget } from '../types';

export function mockLibraryRequest() {
	const get = jest.fn();

	jest.mocked( httpService ).mockReturnValue( { get } as never );

	return {
		get,
		resolveWith: ( widgets: LibraryWidget[] ) =>
			get.mockResolvedValueOnce( createMockHttpResponse( { data: widgets, meta: {} } ) ),
		reject: () => get.mockRejectedValueOnce( new Error( 'Request failed with status code 503' ) ),
	};
}
