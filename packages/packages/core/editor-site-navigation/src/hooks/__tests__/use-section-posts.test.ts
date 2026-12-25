import { renderHook } from '@testing-library/react';

import { EMPTY_SITE_CONTENT_STATUS_FILTERS } from '../../site-content-status-filter';
import { useHomepage } from '../use-homepage';
import { usePosts } from '../use-posts';
import { usePostsBaselineTotal } from '../use-posts-baseline-total';
import { useSectionPosts } from '../use-section-posts';

jest.mock( '../use-posts' );
jest.mock( '../use-posts-baseline-total' );
jest.mock( '../use-homepage' );

const makePost = ( id: number, type: 'page' | 'post' = 'page' ) => ( {
	id,
	type,
	title: { rendered: `Post ${ id }` },
	status: 'publish',
	link: 'www.test.demo',
	user_can: { edit: true, delete: true },
} );

const mockPosts = ( posts: ReturnType< typeof makePost >[], extra: Record< string, unknown > = {} ) => {
	jest.mocked( usePosts ).mockReturnValue( {
		data: { posts, total: posts.length },
		isError: false,
		isPending: false,
		isPlaceholderData: false,
		isFetchingNextPage: false,
		hasNextPage: false,
		fetchNextPage: jest.fn(),
		...extra,
	} as unknown as ReturnType< typeof usePosts > );
};

const baseParams = {
	debouncedSearch: '',
	siteContentSort: 'newest' as const,
	statusFilters: EMPTY_SITE_CONTENT_STATUS_FILTERS,
} as const;

describe( 'useSectionPosts', () => {
	beforeEach( () => {
		jest.mocked( usePostsBaselineTotal ).mockReturnValue( { data: undefined } as never );
		jest.mocked( useHomepage ).mockReturnValue( { data: 2 } as never );
	} );

	it( 'marks the homepage and pins it first for pages when the sort pins the homepage', () => {
		// Arrange.
		mockPosts( [ makePost( 1 ), makePost( 2 ), makePost( 3 ) ] );

		// Act.
		const { result } = renderHook( () =>
			useSectionPosts( { ...baseParams, type: 'page', siteContentSort: 'oldest' as const } )
		);

		// Assert.
		expect( result.current.posts.map( ( post ) => post.id ) ).toEqual( [ 2, 1, 3 ] );
		expect( result.current.posts[ 0 ] ).toMatchObject( { isHome: true } );
	} );

	it( 'does not mark or pin a homepage for post types without homepage support', () => {
		// Arrange.
		mockPosts( [ makePost( 1, 'post' ), makePost( 2, 'post' ) ] );

		// Act.
		const { result } = renderHook( () =>
			useSectionPosts( { ...baseParams, type: 'post', siteContentSort: 'oldest' as const } )
		);

		// Assert.
		expect( result.current.posts.map( ( post ) => post.id ) ).toEqual( [ 1, 2 ] );
		expect( result.current.posts[ 0 ] ).not.toHaveProperty( 'isHome' );
	} );

	it( 'reports the list as stale while previous results are kept for a new query', () => {
		// Arrange.
		mockPosts( [ makePost( 1 ) ], { isPlaceholderData: true } );

		// Act.
		const { result } = renderHook( () => useSectionPosts( { ...baseParams, type: 'page' } ) );

		// Assert.
		expect( result.current.isStale ).toBe( true );
	} );

	it( 'reports narrowed state when a search is active', () => {
		// Arrange.
		mockPosts( [] );

		// Act.
		const { result } = renderHook( () =>
			useSectionPosts( { ...baseParams, type: 'page', debouncedSearch: 'about' } )
		);

		// Assert.
		expect( result.current.isNarrowed ).toBe( true );
		expect( result.current.posts ).toEqual( [] );
	} );

	it( 'treats a resolved empty result as loaded', () => {
		// Arrange.
		mockPosts( [] );

		// Act.
		const { result } = renderHook( () => useSectionPosts( { ...baseParams, type: 'page' } ) );

		// Assert.
		expect( result.current.hasLoadedPosts ).toBe( true );
	} );

	it( 'treats missing data as not loaded', () => {
		// Arrange.
		jest.mocked( usePosts ).mockReturnValue( {
			data: { posts: undefined, total: 0 },
			isPending: true,
		} as unknown as ReturnType< typeof usePosts > );

		// Act.
		const { result } = renderHook( () => useSectionPosts( { ...baseParams, type: 'page' } ) );

		// Assert.
		expect( result.current.hasLoadedPosts ).toBe( false );
	} );
} );
