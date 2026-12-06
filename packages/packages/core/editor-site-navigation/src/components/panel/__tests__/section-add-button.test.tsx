import * as React from 'react';
import { renderWithQuery } from 'test-utils';
import { fireEvent, screen } from '@testing-library/react';

import { PostListContextProvider } from '../../../contexts/post-list-context';
import useUser from '../../../hooks/use-user';
import SectionAddButton from '../section-add-button';

jest.mock( '../../../hooks/use-user' );

const mockUserCapabilities = ( capabilities: Record< string, boolean > ) => {
	jest.mocked( useUser ).mockReturnValue( {
		isLoading: false,
		data: { capabilities },
	} as unknown as ReturnType< typeof useUser > );
};

describe( 'SectionAddButton', () => {
	afterEach( () => {
		jest.clearAllMocks();
	} );

	it( 'is disabled for pages when the user cannot create pages', () => {
		// Arrange.
		mockUserCapabilities( { edit_pages: false, edit_posts: true } );

		// Act.
		renderWithQuery(
			<PostListContextProvider type="page" setError={ () => {} }>
				<SectionAddButton />
			</PostListContextProvider>
		);

		// Assert.
		expect( screen.getByRole( 'button', { name: 'New Page' } ) ).toBeDisabled();
	} );

	it( 'is disabled for posts when the user cannot create posts, even if they can create pages', () => {
		// Arrange.
		mockUserCapabilities( { edit_pages: true, edit_posts: false } );

		// Act.
		renderWithQuery(
			<PostListContextProvider type="post" setError={ () => {} }>
				<SectionAddButton />
			</PostListContextProvider>
		);

		// Assert.
		expect( screen.getByRole( 'button', { name: 'New Post' } ) ).toBeDisabled();
	} );

	it( 'runs onBeforeCreate when the user can create', () => {
		// Arrange.
		mockUserCapabilities( { edit_pages: true } );
		const onBeforeCreate = jest.fn();

		renderWithQuery(
			<PostListContextProvider type="page" setError={ () => {} }>
				<SectionAddButton onBeforeCreate={ onBeforeCreate } />
			</PostListContextProvider>
		);

		// Act.
		fireEvent.click( screen.getByRole( 'button', { name: 'New Page' } ) );

		// Assert.
		expect( onBeforeCreate ).toHaveBeenCalledTimes( 1 );
	} );
} );
