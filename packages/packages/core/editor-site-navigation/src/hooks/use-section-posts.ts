import { useMemo } from 'react';

import { type Slug } from '../api/post';
import { getSiteContentType } from '../content-types';
import { shouldPinHomepageForSiteContentSort, type SiteContentSortOption } from '../site-content-sort';
import {
	isSiteContentListNarrowed,
	isSiteContentTrashFilterActive,
	type SiteContentStatusFilters,
} from '../site-content-status-filter';
import { useHomepage } from './use-homepage';
import { usePosts } from './use-posts';
import { usePostsBaselineTotal } from './use-posts-baseline-total';

type Params = {
	type: Slug;
	debouncedSearch: string;
	statusFilters: SiteContentStatusFilters;
	siteContentSort: SiteContentSortOption;
};

export function useSectionPosts( { type, debouncedSearch, statusFilters, siteContentSort }: Params ) {
	const {
		data: { posts, total },
		isError,
		isPending,
		isPlaceholderData,
		fetchNextPage,
		hasNextPage,
		isFetchingNextPage,
	} = usePosts( type, debouncedSearch, statusFilters, siteContentSort );

	const isNarrowed = isSiteContentListNarrowed( statusFilters, debouncedSearch );
	const isTrashFilter = isSiteContentTrashFilterActive( statusFilters );
	const baselineStatus = isTrashFilter ? 'trash' : 'any';
	const { data: baselineTotal } = usePostsBaselineTotal( type, isNarrowed, baselineStatus );
	const { data: homepageId } = useHomepage();
	const supportsHomepage = Boolean( getSiteContentType( type ).supportsHomepage );

	const sectionPosts = useMemo( () => {
		if ( ! posts ) {
			return [];
		}

		const mappedPosts = supportsHomepage
			? posts.map( ( post ) => ( { ...post, isHome: post.id === homepageId } ) )
			: posts;

		const shouldPinHomepage = supportsHomepage && shouldPinHomepageForSiteContentSort( siteContentSort );

		if ( ! shouldPinHomepage ) {
			return mappedPosts;
		}

		return [ ...mappedPosts ].sort( ( a, b ) => {
			if ( a.id === homepageId ) {
				return -1;
			}

			if ( b.id === homepageId ) {
				return 1;
			}

			return 0;
		} );
	}, [ homepageId, posts, siteContentSort, supportsHomepage ] );

	return {
		baselineTotal,
		fetchNextPage,
		hasNextPage,
		isError,
		isFetchingNextPage,
		isNarrowed,
		isPending,
		// True while the rows on screen belong to the previous search, filter or sort (kept by `keepPreviousData`).
		isStale: isPlaceholderData,
		isTrashFilter,
		posts: sectionPosts,
		total,
		hasLoadedPosts: posts !== undefined,
	};
}
