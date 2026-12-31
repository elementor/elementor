import { useRef } from 'react';
import { useQuery } from '@elementor/query';

import { apiClient } from '../api';
import { isConsentRequiredError } from '../utils/is-consent-required-error';

const QUERY_KEY = [ 'widgets-library' ];

export function useLibraryWidgets() {
	const isRetryRef = useRef( false );

	const { data, error, isPending, refetch } = useQuery( {
		// eslint-disable-next-line @tanstack/query/exhaustive-deps -- a retry returns the same data, so it shares the cache entry.
		queryKey: QUERY_KEY,
		queryFn: () => {
			const isRetry = isRetryRef.current;
			isRetryRef.current = false;

			return isRetry ? apiClient.retryGetWidgets() : apiClient.getWidgets();
		},
		// The HTTP client already retries failed requests, so retrying here would multiply them.
		retry: false,
	} );

	const retry = () => {
		isRetryRef.current = true;

		return refetch();
	};

	return { data, isPending, isConsentRequired: isConsentRequiredError( error ), reload: refetch, retry };
}
