import { renderHook } from '@testing-library/react';

import { EMPTY_SITE_CONTENT_STATUS_FILTERS } from '../../site-content-status-filter';
import { trackSiteContent } from '../../utils/tracking';
import { useTrackSiteContentList } from '../use-track-site-content-list';

jest.mock( '../../utils/tracking', () => ( { trackSiteContent: jest.fn() } ) );

const RESULTS_COUNT = 3;

const INITIAL_PROPS: Parameters< typeof useTrackSiteContentList >[ 0 ] = {
	contentType: 'page',
	debouncedSearch: '',
	isStale: false,
	siteContentSort: 'oldest',
	statusFilters: EMPTY_SITE_CONTENT_STATUS_FILTERS,
	total: RESULTS_COUNT,
};

const renderTracking = () => renderHook( useTrackSiteContentList, { initialProps: INITIAL_PROPS } );

describe( 'useTrackSiteContentList', () => {
	beforeEach( () => {
		jest.clearAllMocks();
	} );

	it( 'should not track anything on mount', () => {
		// Act.
		renderTracking();

		// Assert.
		expect( trackSiteContent ).not.toHaveBeenCalled();
	} );

	it( 'should track a search only once the list is up to date', () => {
		// Arrange.
		const { rerender } = renderTracking();

		// Act.
		rerender( { ...INITIAL_PROPS, debouncedSearch: 'about', isStale: true } );

		// Assert.
		expect( trackSiteContent ).not.toHaveBeenCalled();

		// Act.
		rerender( { ...INITIAL_PROPS, debouncedSearch: 'about' } );

		// Assert.
		expect( trackSiteContent ).toHaveBeenCalledTimes( 1 );
		expect( trackSiteContent ).toHaveBeenCalledWith( 'search', {
			content_type: 'page',
			results_count: RESULTS_COUNT,
		} );
	} );

	it( 'should send the user input only when there are no results', () => {
		// Arrange.
		const { rerender } = renderTracking();

		// Act.
		rerender( { ...INITIAL_PROPS, debouncedSearch: 'missing', total: 0 } );

		// Assert.
		expect( trackSiteContent ).toHaveBeenCalledWith( 'search', {
			content_type: 'page',
			results_count: 0,
			user_input: 'missing',
		} );
	} );

	it( 'should not track a cleared search', () => {
		// Arrange.
		const { rerender } = renderTracking();
		rerender( { ...INITIAL_PROPS, debouncedSearch: 'about' } );
		jest.clearAllMocks();

		// Act.
		rerender( INITIAL_PROPS );

		// Assert.
		expect( trackSiteContent ).not.toHaveBeenCalled();
	} );

	it( 'should track a sort change', () => {
		// Arrange.
		const { rerender } = renderTracking();

		// Act.
		rerender( { ...INITIAL_PROPS, siteContentSort: 'newest' } );

		// Assert.
		expect( trackSiteContent ).toHaveBeenCalledTimes( 1 );
		expect( trackSiteContent ).toHaveBeenCalledWith( 'sortChanged', { content_type: 'page', sort: 'newest' } );
	} );

	it( 'should report applied, removed and cleared filters', () => {
		// Arrange.
		const { rerender } = renderTracking();
		const draft = { ...EMPTY_SITE_CONTENT_STATUS_FILTERS, draft: true };

		// Act.
		rerender( { ...INITIAL_PROPS, statusFilters: draft } );
		rerender( { ...INITIAL_PROPS, statusFilters: { ...draft, publish: true } } );
		rerender( { ...INITIAL_PROPS, statusFilters: draft } );
		rerender( INITIAL_PROPS );

		// Assert.
		expect( jest.mocked( trackSiteContent ).mock.calls ).toEqual( [
			[ 'filterChanged', { content_type: 'page', action: 'applied', filters: [ 'draft' ] } ],
			[ 'filterChanged', { content_type: 'page', action: 'applied', filters: [ 'publish', 'draft' ] } ],
			[ 'filterChanged', { content_type: 'page', action: 'removed', filters: [ 'draft' ] } ],
			[ 'filterChanged', { content_type: 'page', action: 'cleared', filters: [] } ],
		] );
	} );
} );
