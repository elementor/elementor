import * as React from 'react';
import { renderWithQuery } from 'test-utils';
import { screen } from '@testing-library/react';

import { ContentPanelCoordinatorProvider } from '../../../contexts/content-panel-coordinator';
import { PostListContextProvider } from '../../../contexts/post-list-context';
import { SiteContentSectionToolbarProvider } from '../../../contexts/site-content-section-toolbar';
import { registerSiteContentSection, resetSiteContentSections } from '../../../site-content-sections';
import ShellPanelBodyContent from '../shell-panel-body-content';

jest.mock( '../../../hooks/use-posts-baseline-total', () => ( {
	usePostsBaselineTotal: jest.fn( () => ( {
		data: 0,
		isPending: false,
	} ) ),
} ) );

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

describe( 'ShellPanelBodyContent', () => {
	afterEach( () => {
		resetSiteContentSections();
	} );

	it( 'renders the hub when currentView is null', () => {
		renderWithQuery(
			<ShellPanelBodyContent
				accessiblePostTypes={ [ 'page' ] }
				currentView={ null }
				isUserPending={ false }
				onSelectSection={ jest.fn() }
				showUserLoadError={ false }
			/>
		);

		expect( screen.getByRole( 'button', { name: 'Pages' } ) ).toBeInTheDocument();
	} );

	it( 'renders a flat post list when a post type is selected', () => {
		renderWithQuery(
			<ContentPanelCoordinatorProvider>
				<PostListContextProvider setError={ jest.fn() } type="page">
					<SiteContentSectionToolbarProvider statusFilterCountSlugs={ [ 'page' ] }>
						<ShellPanelBodyContent
							accessiblePostTypes={ [ 'page' ] }
							currentView="page"
							isUserPending={ false }
							onSelectSection={ jest.fn() }
							showUserLoadError={ false }
						/>
					</SiteContentSectionToolbarProvider>
				</PostListContextProvider>
			</ContentPanelCoordinatorProvider>
		);

		expect( screen.getByPlaceholderText( 'Search' ) ).toBeInTheDocument();
	} );

	it( 'renders a registered extension section when selected', () => {
		registerSiteContentSection( {
			id: 'popups',
			render: () => <div>Popups extension body</div>,
		} );

		renderWithQuery(
			<ShellPanelBodyContent
				accessiblePostTypes={ [ 'page' ] }
				currentView="popups"
				isUserPending={ false }
				onSelectSection={ jest.fn() }
				showUserLoadError={ false }
			/>
		);

		expect( screen.getByText( 'Popups extension body' ) ).toBeInTheDocument();
	} );
} );
