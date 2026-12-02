import * as React from 'react';
import { PageTypeIcon } from '@elementor/icons';
import { render, screen } from '@testing-library/react';

import { PostTypeSiteContentEmptyState } from '../post-type-site-content-empty-state';
import { SiteContentEmptyState } from '../site-content-empty-state';

describe( 'SiteContentEmptyState', () => {
	it( 'renders icon, title, and description', () => {
		render(
			<SiteContentEmptyState
				description="Create your first page to start building your website."
				icon={ <PageTypeIcon data-testid="empty-icon" /> }
				title="No pages yet"
			/>
		);

		expect( screen.getByTestId( 'empty-icon' ) ).toBeInTheDocument();
		expect( screen.getByText( 'No pages yet' ) ).toBeInTheDocument();
		expect(
			screen.getByText( 'Create your first page to start building your website.' )
		).toBeInTheDocument();
	} );
} );

describe( 'PostTypeSiteContentEmptyState', () => {
	it( 'renders page copy', () => {
		render( <PostTypeSiteContentEmptyState type="page" /> );

		expect( screen.getByText( 'No pages yet' ) ).toBeInTheDocument();
		expect(
			screen.getByText( 'Create your first page to start building your website.' )
		).toBeInTheDocument();
	} );

	it( 'renders post copy', () => {
		render( <PostTypeSiteContentEmptyState type="post" /> );

		expect( screen.getByText( 'No posts yet' ) ).toBeInTheDocument();
		expect(
			screen.getByText( 'Create your first post to share articles, news, and updates.' )
		).toBeInTheDocument();
	} );
} );