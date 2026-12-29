import { useQuery, useQueryClient } from '@elementor/query';

import { apiClient } from '../api';

const QUERY_KEY = [ 'widgets-library' ];

export function useLibraryWidgets() {
	const queryClient = useQueryClient();

	const { data, isPending } = useQuery( {
		queryKey: QUERY_KEY,
		queryFn: apiClient.getWidgets,
		// The HTTP client already retries failed requests, so retrying here would multiply them.
		retry: false,
	} );

	const retry = () =>
		queryClient.prefetchQuery( {
			queryKey: QUERY_KEY,
			queryFn: apiClient.retryGetWidgets,
		} );

	return { data, isPending, retry };
}
