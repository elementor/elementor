import { useQuery } from '@elementor/query';

import { apiClient } from './api';

export const EDITOR_CURRENT_USER_QUERY_KEY = 'editor-current-user';

// The user only changes through `useUpdateCurrentUser`, which invalidates this query.
// Without this, every remount (e.g. selecting another element) refetches the user.
export const EDITOR_CURRENT_USER_STALE_TIME = Infinity;

export const useCurrentUser = () =>
	useQuery( {
		queryKey: [ EDITOR_CURRENT_USER_QUERY_KEY ],
		queryFn: apiClient.get,
		staleTime: EDITOR_CURRENT_USER_STALE_TIME,
	} );
