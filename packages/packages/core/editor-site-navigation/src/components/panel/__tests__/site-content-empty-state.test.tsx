import * as React from 'react';
import { render, screen } from '@testing-library/react';

import { SiteContentEmptyState } from '../site-content-empty-state';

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
