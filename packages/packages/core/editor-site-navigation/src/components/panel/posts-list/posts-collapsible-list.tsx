import * as React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Box, Skeleton, Typography } from '@elementor/ui';
import { __, _n, sprintf } from '@wordpress/i18n';

import { getSiteContentType, isSiteContentCreateLocked } from '../../../content-types';
import { useContentPanelCoordinator } from '../../../contexts/content-panel-coordinator';
import { type SiteContentCreateSource, usePostListContext } from '../../../contexts/post-list-context';
import {
	SiteContentSectionToolbarProvider,
	useSiteContentSectionToolbar,
} from '../../../contexts/site-content-section-toolbar';
import { usePostListPagination } from '../../../hooks/use-post-list-pagination';
import { useSectionPosts } from '../../../hooks/use-section-posts';
import { useTrackSiteContentList } from '../../../hooks/use-track-site-content-list';
import {
	hasActiveSiteContentStatusFilters,
	isSiteContentTrashFilterActive,
	serializeSiteContentStatusFilters,
} from '../../../site-content-status-filter';
import { trackSiteContent } from '../../../utils/tracking';
import { contentPanelStaleListSx, contentPanelVisuallyHiddenSx } from '../content-panel-chrome';
import ContentPanelSectionToolbar from '../content-panel-section-toolbar';
import { PostTypeSiteContentEmptyState } from '../post-type-site-content-empty-state';
import SectionAddButton, { type SectionAddButtonRef } from '../section-add-button';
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
	const sectionAddRef = useRef< SectionAddButtonRef >( null );

	const {
		baselineTotal,
		fetchNextPage,
		hasLoadedPosts,
		hasNextPage,
		isError: postsError,
		isFetchingNextPage,
		isNarrowed,
		isPending: postsPending,
		isStale,
		isTrashFilter,
		posts,
		total,
	} = useSectionPosts( { type, debouncedSearch, statusFilters, siteContentSort } );
	const statusFiltersKey = serializeSiteContentStatusFilters( statusFilters );

	useTrackSiteContentList( {
		contentType: type,
		debouncedSearch,
		isStale: isStale || postsPending,
		siteContentSort,
		statusFilters,
		total,
	} );

	useEffect( () => {
		if ( isTrashFilter ) {
			resetEditMode();
		}
	}, [ isTrashFilter, resetEditMode ] );

	const startCreate = useCallback(
		( source: SiteContentCreateSource = 'header_menu' ) => {
			if ( isSiteContentCreateLocked( type ) ) {
				sectionAddRef.current?.togglePromotion();
				return;
			}

			if ( isSiteContentTrashFilterActive( statusFilters ) ) {
				clearStatusFilters();
			}

			setEditMode( { mode: 'create', details: { source } } );
		},
		[ clearStatusFilters, setEditMode, statusFilters, type ]
	);

	useEffect( () => {
		registerSection( type, {
			setExpanded: setIsOpen,
			startCreate,
		} );

		return () => unregisterSection( type );
	}, [ registerSection, startCreate, type, unregisterSection ] );

	const pagination = usePostListPagination( {
		fetchNextPage,
		hasNextPage,
		isFetchingNextPage,
		loadedCount: posts.length,
		resetKey: `${ type }:${ debouncedSearch }:${ statusFiltersKey }:${ siteContentSort }`,
		totalCount: total,
	} );

	const displayedPosts = useMemo(
		() => posts.slice( 0, pagination.visibleCount ),
		[ posts, pagination.visibleCount ]
	);

	const handleLoadMore = () => {
		trackSiteContent( 'listExpanded', { content_type: type, action: 'load_more' } );
		pagination.handleLoadMore();
	};

	const handleShowLess = () => {
		trackSiteContent( 'listExpanded', { content_type: type, action: 'show_less' } );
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

		if ( ( debouncedSearch || hasActiveSiteContentStatusFilters( statusFilters ) ) && posts.length > 0 ) {
			setIsOpen( true );
		}
	}, [ debouncedSearch, posts.length, isFlatLayout, statusFilters ] );

	if ( postsError ) {
		return <ErrorState />;
	}

	if ( postsPending && ! hasLoadedPosts ) {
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
	const sectionTitle = getSiteContentType( type ).labels.plural_name;
	const showNoResults = isNarrowed && posts.length === 0 && ! isStale;
	const showEmptyState = ! isNarrowed && total === 0 && ! [ 'duplicate', 'create' ].includes( editMode.mode );
	const countChipLabel = isNarrowed && baselineTotal !== undefined ? `${ total } / ${ baselineTotal }` : undefined;

	const resultCountLabel = sprintf(
		/* translators: %d: number of matching items. */
		_n( '%d result', '%d results', total, 'elementor' ),
		total
	);

	const searchAriaLabel = sprintf(
		/* translators: %s: document type plural label. */
		__( 'Search %s', 'elementor' ),
		sectionTitle
	);

	const liveRegion = (
		<Box aria-live="polite" role="status" sx={ showNoResults ? { py: 2, px: 2 } : contentPanelVisuallyHiddenSx }>
			{ showNoResults && (
				<Typography variant="body2" color="text.secondary">
					{ __( 'No results found', 'elementor' ) }
				</Typography>
			) }
			{ isNarrowed && ! isStale && posts.length > 0 && resultCountLabel }
		</Box>
	);

	const listBody = showEmptyState ? (
		<PostTypeSiteContentEmptyState onCreate={ () => startCreate( 'empty_state' ) } />
	) : (
		<>
			<Box aria-hidden component="li" ref={ listTopRef } sx={ { listStyle: 'none' } } />
			{ displayedPosts.map( ( post ) => {
				return <PostListItem key={ post.id } post={ post } />;
			} ) }
			{ ! isTrashFilter && [ 'duplicate', 'create' ].includes( editMode.mode ) && <PostListItem /> }
			<PostListPaginationActions
				canLoadMore={ pagination.canLoadMore }
				canShowLess={ pagination.canShowLess }
				isLoadingMore={ isFetchingNextPage }
				loadMoreButtonRef={ loadMoreButtonRef }
				onLoadMore={ handleLoadMore }
				onShowLess={ handleShowLess }
			/>
		</>
	);

	const isCreating = 'create' === editMode.mode;
	const flatSectionAddAction = isTrashFilter ? undefined : (
		<SectionAddButton
			ref={ sectionAddRef }
			disabled={ isCreating }
			onCreate={ () => startCreate( 'section_add' ) }
		/>
	);
	const accordionSectionAddAction = isTrashFilter ? undefined : (
		<SectionAddButton
			ref={ sectionAddRef }
			disabled={ isCreating }
			onBeforeCreate={ () => setIsOpen( true ) }
			onCreate={ () => startCreate( 'section_add' ) }
		/>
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
				{ liveRegion }
				<Box
					aria-busy={ isStale }
					sx={ { flex: 1, minHeight: 0, overflow: 'auto', ...( isStale ? contentPanelStaleListSx : {} ) } }
				>
					{ listBody }
				</Box>
			</Box>
		);
	}

	return (
		<CollapsibleList
			count={ displayCount }
			countChipLabel={ countChipLabel }
			headerRef={ sectionHeaderRef }
			isBusy={ isStale }
			isOpen={ isOpen }
			onOpenChange={ setIsOpen }
			sectionToolbar={
				<>
					{ sectionToolbar }
					{ liveRegion }
				</>
			}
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
