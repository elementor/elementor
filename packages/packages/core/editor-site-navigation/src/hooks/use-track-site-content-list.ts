import { useEffect, useRef } from 'react';

import { type SiteContentSortOption } from '../site-content-sort';
import { getActiveSiteContentStatusFilterKeys, type SiteContentStatusFilters } from '../site-content-status-filter';
import { trackSiteContent } from '../utils/tracking';

type Args = {
	contentType: string;
	debouncedSearch: string;
	isStale: boolean;
	siteContentSort: SiteContentSortOption;
	statusFilters: SiteContentStatusFilters;
	total: number;
};

export function useTrackSiteContentList( {
	contentType,
	debouncedSearch,
	isStale,
	siteContentSort,
	statusFilters,
	total,
}: Args ) {
	const trackedSearchRef = useRef( debouncedSearch );
	const trackedSortRef = useRef( siteContentSort );
	const trackedFiltersRef = useRef( getActiveSiteContentStatusFilterKeys( statusFilters ) );

	useEffect( () => {
		if ( isStale || trackedSearchRef.current === debouncedSearch ) {
			return;
		}

		trackedSearchRef.current = debouncedSearch;

		if ( debouncedSearch ) {
			trackSiteContent( 'search', {
				content_type: contentType,
				results_count: total,
				...( total === 0 && { user_input: debouncedSearch } ),
			} );
		}
	}, [ contentType, debouncedSearch, isStale, total ] );

	useEffect( () => {
		if ( trackedSortRef.current === siteContentSort ) {
			return;
		}

		trackedSortRef.current = siteContentSort;

		trackSiteContent( 'sortChanged', { content_type: contentType, sort: siteContentSort } );
	}, [ contentType, siteContentSort ] );

	useEffect( () => {
		const previous = trackedFiltersRef.current;
		const next = getActiveSiteContentStatusFilterKeys( statusFilters );
		const applied = next.filter( ( key ) => ! previous.includes( key ) );
		const removed = previous.filter( ( key ) => ! next.includes( key ) );

		trackedFiltersRef.current = next;

		if ( ! applied.length && ! removed.length ) {
			return;
		}

		const removalAction = next.length ? 'removed' : 'cleared';

		trackSiteContent( 'filterChanged', {
			content_type: contentType,
			action: applied.length ? 'applied' : removalAction,
			filters: next,
		} );
	}, [ contentType, statusFilters ] );
}
