import * as React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Box, Skeleton, Typography } from '@elementor/ui';
import { __, sprintf } from '@wordpress/i18n';

import { postTypesMap } from '../../../api/post';
import { useContentPanelCoordinator } from '../../../contexts/content-panel-coordinator';
import { usePostListContext } from '../../../contexts/post-list-context';
import {
	SiteContentSectionToolbarProvider,
	useSiteContentSectionToolbar,
} from '../../../contexts/site-content-section-toolbar';
import { useHomepage } from '../../../hooks/use-homepage';
import { usePostListPagination } from '../../../hooks/use-post-list-pagination';
import { usePosts } from '../../../hooks/use-posts';
import { usePostsBaselineTotal } from '../../../hooks/use-posts-baseline-total';
import { shouldPinHomepageForSiteContentSort } from '../../../site-content-sort';
import {
	hasActiveSiteContentStatusFilters,
	isSiteContentListNarrowed,
	isSiteContentTrashFilterActive,
	serializeSiteContentStatusFilters,
} from '../../../site-content-status-filter';
import ContentPanelSectionToolbar from '../content-panel-section-toolbar';
import { PostTypeSiteContentEmptyState } from '../post-type-site-content-empty-state';
import SectionAddButton from '../section-add-button';
import CollapsibleList from './collapsible-list';
import ErrorState from './error-state';
import PostListItem from './post-list-item';
import PostListPaginationActions from './post-list-pagination-actions';

type Props = {
	isOpenByDefault?: boolean;
	layout?: 'accordion' | 'flat';
};

function PostsCollapsibleListContent( { isOpenByDefault = false, layout = 'accordion' }: Props ) {
	const isFlatLayout = layout === 'flat';
	const { type, editMode, resetEditMode, setEditMode } = usePostListContext();
	const { registerSection, unregisterSection } = useContentPanelCoordinator();
	const { clearStatusFilters, debouncedSearch, siteContentSort, statusFilters } = useSiteContentSectionToolbar();
	const [ isOpen, setIsOpen ] = useState( isFlatLayout || isOpenByDefault );
	const focusAfterShowLessRef = useRef( false );
	const listTopRef = useRef< HTMLDivElement | null >( null );
	const loadMoreButtonRef = useRef< HTMLButtonElement | null >( null );
	const sectionHeaderRef = useRef< HTMLDivElement | null >( null );

	const {
		data: { posts, total },
		isError: postsError,
		isPending: postsPending,
		fetchNextPage,
		hasNextPage,
		isFetchingNextPage,
	} = usePosts( type, debouncedSearch, statusFilters, siteContentSort );
	const isNarrowed = isSiteContentListNarrowed( statusFilters, debouncedSearch );
	const isTrashFilter = isSiteContentTrashFilterActive( statusFilters );
	const baselineStatus = isTrashFilter ? 'trash' : 'any';
	const { data: baselineTotal } = usePostsBaselineTotal( type, isNarrowed, baselineStatus );
	const { data: homepageId } = useHomepage();
	const isPageType = type === 'page';
	const statusFiltersKey = serializeSiteContentStatusFilters( statusFilters );

	useEffect( () => {
		if ( isTrashFilter ) {
			resetEditMode();
		}
	}, [ isTrashFilter, resetEditMode ] );

	useEffect( () => {
		registerSection( type, {
			setExpanded: setIsOpen,
			startCreate: () => {
				if ( isSiteContentTrashFilterActive( statusFilters ) ) {
					clearStatusFilters();
				}

				setEditMode( { mode: 'create', details: {} } );
			},
		} );

		return () => unregisterSection( type );
	}, [ clearStatusFilters, registerSection, setEditMode, statusFilters, type, unregisterSection ] );

	const filteredPosts = useMemo( () => {
		if ( ! posts ) {
			return [];
		}

		const mappedPosts = isPageType
			? posts.map( ( post ) => ( { ...post, isHome: post.id === homepageId } ) )
			: posts;

		const shouldPinHomepage = isPageType && shouldPinHomepageForSiteContentSort( siteContentSort );

		const sorted = shouldPinHomepage
			? [ ...mappedPosts ].sort( ( a, b ) => {
					if ( a.id === homepageId ) {
						return -1;
					}

					if ( b.id === homepageId ) {
						return 1;
					}

					return 0;
			  } )
			: mappedPosts;

		return sorted;
	}, [ homepageId, isPageType, posts, siteContentSort ] );

	const pagination = usePostListPagination( {
		fetchNextPage,
		hasNextPage,
		isFetchingNextPage,
		loadedCount: filteredPosts.length,
		resetKey: `${ type }:${ debouncedSearch }:${ statusFiltersKey }:${ siteContentSort }`,
		totalCount: total,
	} );

	const displayedPosts = useMemo(
		() => filteredPosts.slice( 0, pagination.visibleCount ),
		[ filteredPosts, pagination.visibleCount ]
	);

	const handleShowLess = () => {
		focusAfterShowLessRef.current = true;
		pagination.handleShowLess();

		const listTop = listTopRef.current;

		if ( listTop && typeof listTop.scrollIntoView === 'function' ) {
			listTop.scrollIntoView( { block: 'nearest' } );
		}
	};

	useEffect( () => {
		if ( ! focusAfterShowLessRef.current ) {
			return;
		}

		focusAfterShowLessRef.current = false;

		const loadMoreButton = loadMoreButtonRef.current;

		if ( loadMoreButton ) {
			loadMoreButton.focus();
			return;
		}

		sectionHeaderRef.current?.focus();
	}, [ pagination.canLoadMore, pagination.visibleCount ] );

	useEffect( () => {
		if ( isFlatLayout ) {
			return;
		}

		if ( ( debouncedSearch || hasActiveSiteContentStatusFilters( statusFilters ) ) && filteredPosts.length > 0 ) {
			setIsOpen( true );
		}
	}, [ debouncedSearch, filteredPosts.length, isFlatLayout, statusFilters ] );

	if ( postsError ) {
		return <ErrorState />;
	}

	if ( postsPending && ! posts?.length ) {
		return (
			<Box sx={ { px: 2 } }>
				<Box>
					<Skeleton sx={ { my: 3 } } animation="wave" variant="rounded" width="100%" height="24px" />
					<Skeleton sx={ { my: 3 } } animation="wave" variant="rounded" width="70%" height="24px" />
					<Skeleton sx={ { my: 3 } } animation="wave" variant="rounded" width="70%" height="24px" />
					<Skeleton sx={ { my: 3 } } animation="wave" variant="rounded" width="70%" height="24px" />
				</Box>
			</Box>
		);
	}

	const displayCount = total;
	const sectionTitle = postTypesMap[ type ].labels.plural_name;
	const showNoResults =
		( debouncedSearch || hasActiveSiteContentStatusFilters( statusFilters ) ) && filteredPosts.length === 0;
	const showEmptyState =
		! isNarrowed && total === 0 && ! showNoResults && ! [ 'duplicate', 'create' ].includes( editMode.mode );
	const countChipLabel = isNarrowed && baselineTotal !== undefined ? `${ total } / ${ baselineTotal }` : undefined;

	const searchAriaLabel = sprintf(
		/* translators: %s: document type plural label. */
		__( 'Search %s', 'elementor' ),
		sectionTitle
	);

	const listBody = showEmptyState ? (
		<PostTypeSiteContentEmptyState type={ type } />
	) : (
		<>
			{ showNoResults && (
				<Box sx={ { py: 2, px: 2 } }>
					<Typography variant="body2" color="text.secondary">
						{ __( 'No results found', 'elementor' ) }
					</Typography>
				</Box>
			) }
			<Box ref={ listTopRef } />
			{ displayedPosts.map( ( post ) => {
				return <PostListItem key={ post.id } post={ post } />;
			} ) }
			{ ! isTrashFilter && [ 'duplicate', 'create' ].includes( editMode.mode ) && <PostListItem /> }
			<PostListPaginationActions
				canLoadMore={ pagination.canLoadMore }
				canShowLess={ pagination.canShowLess }
				isLoadingMore={ isFetchingNextPage }
				loadMoreButtonRef={ loadMoreButtonRef }
				onLoadMore={ pagination.handleLoadMore }
				onShowLess={ handleShowLess }
			/>
		</>
	);

	const flatSectionAddAction = isTrashFilter ? undefined : <SectionAddButton />;
	const accordionSectionAddAction = isTrashFilter ? undefined : (
		<SectionAddButton onBeforeCreate={ () => setIsOpen( true ) } />
	);

	const sectionToolbar = (
		<ContentPanelSectionToolbar
			addAction={ isFlatLayout ? flatSectionAddAction : accordionSectionAddAction }
			actionsInHeader={ isFlatLayout }
			searchAriaLabel={ searchAriaLabel }
		/>
	);

	if ( isFlatLayout ) {
		return (
			<Box sx={ { display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, width: '100%' } }>
				{ sectionToolbar }
				<Box sx={ { flex: 1, minHeight: 0, overflow: 'auto' } }>{ listBody }</Box>
			</Box>
		);
	}

	return (
		<CollapsibleList
			count={ displayCount }
			countChipLabel={ countChipLabel }
			headerRef={ sectionHeaderRef }
			isOpen={ isOpen }
			onOpenChange={ setIsOpen }
			sectionToolbar={ sectionToolbar }
			title={ sectionTitle }
		>
			{ listBody }
		</CollapsibleList>
	);
}

export default function PostsCollapsibleList( props: Props ) {
	const { type } = usePostListContext();
	const isFlatLayout = props.layout === 'flat';
	const content = <PostsCollapsibleListContent { ...props } />;

	if ( isFlatLayout ) {
		return content;
	}

	return (
		<SiteContentSectionToolbarProvider statusFilterCountSlugs={ [ type ] }>
			{ content }
		</SiteContentSectionToolbarProvider>
	);
}
