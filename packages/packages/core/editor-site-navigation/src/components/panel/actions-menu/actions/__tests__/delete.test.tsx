import * as React from 'react';
import { renderWithTheme } from 'test-utils';
import { fireEvent, screen, waitFor } from '@testing-library/react';

import { type Post } from '../../../../../types';
import Delete, { DeleteDialog } from '../delete';

const mockMutateAsync = jest.fn();
jest.mock( '../../../../../hooks/use-posts-actions', () => ( {
	usePostActions: () => ( {
		deletePost: {
			mutateAsync: mockMutateAsync,
			isPending: false,
		},
	} ),
} ) );

jest.mock( '@elementor/editor-documents', () => ( {
	__useActiveDocument: jest.fn(),
} ) );

const post: Post = {
	id: 1,
	title: {
		rendered: 'Test Page',
	},
	status: 'publish',
	type: 'page',
	link: 'https://example.local/test-page',
	isHome: false,
	user_can: {
		edit: true,
		delete: true,
	},
};

describe( '@elementor/editor-site-navigation/pages-panel-actions - Delete', () => {
	afterAll( () => {
		jest.clearAllMocks();
	} );

	it( 'should close the menu and request the dialog when clicked', () => {
		const closeMenu = jest.fn();
		const onRequestDelete = jest.fn();

		renderWithTheme( <Delete post={ post } closeMenu={ closeMenu } onRequestDelete={ onRequestDelete } /> );

		const button = screen.getByRole( 'menuitem' );
		expect( button ).not.toHaveAttribute( 'aria-disabled' );

		fireEvent.click( button );

		expect( onRequestDelete ).toHaveBeenCalledTimes( 1 );
		expect( closeMenu ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'should tell the user the page moves to Trash, run the delete action and close', async () => {
		const onClose = jest.fn();

		renderWithTheme( <DeleteDialog post={ post } onClose={ onClose } /> );

		expect( screen.getByText( 'Delete "Test Page"?' ) ).toBeInTheDocument();
		expect(
			screen.getByText( 'The page will be moved to Trash. You can restore it from there.' )
		).toBeInTheDocument();

		const modalButtons = screen.getAllByRole( 'button' );
		expect( modalButtons[ 0 ] ).toHaveTextContent( 'Cancel' );
		expect( modalButtons[ 1 ] ).toHaveTextContent( 'Delete' );

		fireEvent.click( modalButtons[ 1 ] );

		expect( mockMutateAsync ).toHaveBeenCalledTimes( 1 );
		expect( mockMutateAsync ).toHaveBeenCalledWith( post.id );

		await waitFor( () => expect( onClose ).toHaveBeenCalledTimes( 1 ) );
	} );

	it( 'should render Delete disabled when post is homepage', () => {
		// Arrange.
		const homePost: Post = { ...post, status: 'draft', isHome: true };

		// Act.
		renderWithTheme( <Delete post={ homePost } closeMenu={ jest.fn() } onRequestDelete={ jest.fn() } /> );

		// Assert.
		const button = screen.getByRole( 'menuitem' );
		expect( button ).toHaveAttribute( 'aria-disabled', 'true' );
	} );
} );
