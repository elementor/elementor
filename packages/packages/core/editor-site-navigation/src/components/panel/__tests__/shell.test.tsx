import * as React from 'react';
import { renderWithQuery } from 'test-utils';
import { QueryClientProvider } from '@elementor/query';
import { fireEvent, screen } from '@testing-library/react';

import { createPopupsContentType } from '../../../__tests__/content-type-fixtures';
import { registerSiteContentType, resetSiteContentTypes } from '../../../content-types';
import useAccessiblePanelPostTypes from '../../../hooks/use-accessible-panel-post-types';
import Shell from '../shell';

jest.mock( '../../../hooks/use-posts', () => ( {
	usePosts: jest.fn( () => ( {
		isPending: false,
		isError: false,
		data: { posts: [], total: 0 },
		fetchNextPage: jest.fn(),
		hasNextPage: false,
		isFetchingNextPage: false,
	} ) ),
} ) );

jest.mock( '../../../hooks/use-homepage', () => ( {
	useHomepage: jest.fn( () => ( {
		isLoading: false,
		data: undefined,
	} ) ),
} ) );

jest.mock( '../../../hooks/use-user', () => ( {
	__esModule: true,
	default: jest.fn( () => ( {
		isPending: false,
		isError: false,
		data: { capabilities: { edit_pages: true, edit_posts: true } },
	} ) ),
} ) );

jest.mock( '../../../hooks/use-accessible-panel-post-types', () => ( {
	__esModule: true,
	default: jest.fn(),
} ) );

jest.mock( '../../../hooks/use-posts-baseline-total', () => ( {
	usePostsBaselineTotal: jest.fn( () => ( {
		data: 0,
		isPending: false,
	} ) ),
} ) );

const mockUseAccessiblePanelPostTypes = jest.mocked( useAccessiblePanelPostTypes );

describe( 'Shell', () => {
	beforeEach( () => {
		resetSiteContentTypes();
		mockUseAccessiblePanelPostTypes.mockReturnValue( {
			accessiblePostTypes: [ 'page', 'post' ],
			isUserPending: false,
			showUserLoadError: false,
		} );
	} );

	afterEach( () => {
		resetSiteContentTypes();
	} );

	it( 'shows no sections while user capabilities are pending', () => {
		mockUseAccessiblePanelPostTypes.mockReturnValue( {
			accessiblePostTypes: [],
			isUserPending: true,
			showUserLoadError: false,
		} );

		renderWithQuery( <Shell /> );

		expect( screen.queryByPlaceholderText( 'Search' ) ).not.toBeInTheDocument();
		expect( screen.queryByText( 'Pages' ) ).not.toBeInTheDocument();
		expect( screen.queryByText( 'Posts' ) ).not.toBeInTheDocument();
	} );

	it( 'renders only post sections the user can access', () => {
		mockUseAccessiblePanelPostTypes.mockReturnValue( {
			accessiblePostTypes: [ 'post' ],
			isUserPending: false,
			showUserLoadError: false,
		} );

		renderWithQuery( <Shell /> );

		expect( screen.getByText( 'Posts' ) ).toBeInTheDocument();
		expect( screen.queryByText( 'Pages' ) ).not.toBeInTheDocument();
	} );

	it( 'opens the site content hub by default', () => {
		mockUseAccessiblePanelPostTypes.mockReturnValue( {
			accessiblePostTypes: [ 'post' ],
			isUserPending: false,
			showUserLoadError: false,
		} );

		renderWithQuery( <Shell /> );

		expect( screen.getByRole( 'button', { name: 'Posts' } ) ).toBeInTheDocument();
		expect( screen.queryByPlaceholderText( 'Search' ) ).not.toBeInTheDocument();
	} );

	it( 'falls back to all sections when user capabilities fail to load but the env gate allows access', () => {
		mockUseAccessiblePanelPostTypes.mockReturnValue( {
			accessiblePostTypes: [ 'page', 'post' ],
			isUserPending: false,
			showUserLoadError: false,
		} );

		renderWithQuery( <Shell /> );

		expect( screen.getByText( 'Pages' ) ).toBeInTheDocument();
		expect( screen.getByText( 'Posts' ) ).toBeInTheDocument();
	} );

	it( 'lists registered content types on the hub', () => {
		registerSiteContentType( createPopupsContentType() );
		mockUseAccessiblePanelPostTypes.mockReturnValue( {
			accessiblePostTypes: [ 'page', 'post', 'popups' ],
			isUserPending: false,
			showUserLoadError: false,
		} );

		renderWithQuery( <Shell /> );

		expect( screen.getByRole( 'button', { name: 'Popups' } ) ).toBeInTheDocument();
		expect( screen.queryByRole( 'button', { name: 'Content types' } ) ).not.toBeInTheDocument();
	} );

	it( 'shows an error message when user capabilities fail to load', () => {
		mockUseAccessiblePanelPostTypes.mockReturnValue( {
			accessiblePostTypes: [],
			isUserPending: false,
			showUserLoadError: true,
		} );

		renderWithQuery( <Shell /> );

		expect(
			screen.getByText( 'We couldn’t load your content permissions. Try closing and reopening this panel.' )
		).toBeInTheDocument();
	} );

	it( 'falls back to the hub, header included, when the open section becomes inaccessible', () => {
		// Arrange.
		const { queryClient, rerender } = renderWithQuery( <Shell /> );
		fireEvent.click( screen.getByRole( 'button', { name: 'Posts' } ) );
		expect( screen.getByPlaceholderText( 'Search' ) ).toBeInTheDocument();

		// Act.
		mockUseAccessiblePanelPostTypes.mockReturnValue( {
			accessiblePostTypes: [ 'page' ],
			isUserPending: false,
			showUserLoadError: false,
		} );
		rerender(
			<QueryClientProvider client={ queryClient }>
				<Shell />
			</QueryClientProvider>
		);

		// Assert.
		expect( screen.getByText( 'Site content' ) ).toBeInTheDocument();
		expect( screen.getByRole( 'button', { name: 'Pages' } ) ).toBeInTheDocument();
		expect( screen.queryByPlaceholderText( 'Search' ) ).not.toBeInTheDocument();
	} );
} );
