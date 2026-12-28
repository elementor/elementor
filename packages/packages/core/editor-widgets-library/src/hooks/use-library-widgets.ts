import { useQuery } from '@elementor/query';

import { apiClient } from '../api';

const QUERY_KEY = [ 'widgets-library' ];

export function useLibraryWidgets() {
	return useQuery( {
		queryKey: QUERY_KEY,
		queryFn: apiClient.getWidgets,
		// The HTTP client already retries failed requests, so retrying here would multiply them.
		retry: false,
	} );
}
