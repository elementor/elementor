import * as React from 'react';
import { render, screen } from '@testing-library/react';

import { PostListContextProvider } from '../../../contexts/post-list-context';
import { PostTypeSiteContentEmptyState } from '../post-type-site-content-empty-state';
import { SiteContentEmptyState } from '../site-content-empty-state';

jest.mock( '../../../hooks/use-user', () => ( {
	default: jest.fn( () => ( {
		isLoading: false,
		data: {
			capabilities: {
				edit_pages: true,
				edit_posts: true,
			},
		},
	} ) ),
	__esModule: true,
} ) );

const renderPostTypeEmptyState = ( type: 'page' | 'post' ) =>
	render(
		<PostListContextProvider setError={ () => {} } type={ type }>
			<PostTypeSiteContentEmptyState type={ type } />
		</PostListContextProvider>
	);

describe( 'SiteContentEmptyState', () => {
	it( 'renders title and description', () => {
		render(
			<SiteContentEmptyState
				description="Create your first page to start building your website."
				icon={ <span>Icon</span> }
				title="No pages yet"
			/>
		);

		expect( screen.getByText( 'Icon' ) ).toBeInTheDocument();
		expect( screen.getByText( 'No pages yet' ) ).toBeInTheDocument();
		expect( screen.getByText( 'Create your first page to start building your website.' ) ).toBeInTheDocument();
	} );
} );

describe( 'PostTypeSiteContentEmptyState', () => {
	it( 'renders page copy', () => {
		renderPostTypeEmptyState( 'page' );

		expect( screen.getByText( 'No pages yet' ) ).toBeInTheDocument();
		expect( screen.getByText( 'Create your first page to start building your website.' ) ).toBeInTheDocument();
		expect( screen.getByRole( 'button', { name: 'Create a page' } ) ).toBeInTheDocument();
	} );

	it( 'renders post copy', () => {
		renderPostTypeEmptyState( 'post' );

		expect( screen.getByText( 'No posts yet' ) ).toBeInTheDocument();
		expect(
			screen.getByText( 'Create your first post to share articles, news, and updates.' )
		).toBeInTheDocument();
		expect( screen.getByRole( 'button', { name: 'Create a post' } ) ).toBeInTheDocument();
	} );
} );
