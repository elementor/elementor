import * as React from 'react';
import { renderWithQuery } from 'test-utils';
import { screen } from '@testing-library/react';

import { usePostsBaselineTotal } from '../../../hooks/use-posts-baseline-total';
import { SiteContentHome } from '../site-content-home';

jest.mock( '../../../hooks/use-posts-baseline-total', () => ( {
	usePostsBaselineTotal: jest.fn(),
} ) );

const mockUsePostsBaselineTotal = jest.mocked( usePostsBaselineTotal );

describe( 'SiteContentHome', () => {
	beforeEach( () => {
		mockUsePostsBaselineTotal.mockReturnValue( {
			data: 12,
			isPending: false,
		} as ReturnType< typeof usePostsBaselineTotal > );
	} );

	it( 'renders accessible post type rows', () => {
		renderWithQuery(
			<SiteContentHome accessiblePostTypes={ [ 'page', 'post' ] } onSelect={ jest.fn() } />
		);

		expect( screen.getByRole( 'button', { name: 'Pages' } ) ).toBeInTheDocument();
		expect( screen.getByRole( 'button', { name: 'Posts' } ) ).toBeInTheDocument();
	} );

	it( 'shows count chips for post types', () => {
		renderWithQuery( <SiteContentHome accessiblePostTypes={ [ 'page' ] } onSelect={ jest.fn() } /> );

		expect( screen.getByText( '12' ) ).toBeInTheDocument();
	} );
} );