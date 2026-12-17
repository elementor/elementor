import { getQueryClient } from '@elementor/query';

import { apiClient } from './api';
import { EDITOR_CURRENT_USER_QUERY_KEY, EDITOR_CURRENT_USER_STALE_TIME } from './use-current-user';

export async function ensureUser() {
	const queryClient = getQueryClient();

	return queryClient.ensureQueryData( {
		queryKey: [ EDITOR_CURRENT_USER_QUERY_KEY ],
		queryFn: apiClient.get,
		retry: false,
		staleTime: EDITOR_CURRENT_USER_STALE_TIME,
	} );
}
