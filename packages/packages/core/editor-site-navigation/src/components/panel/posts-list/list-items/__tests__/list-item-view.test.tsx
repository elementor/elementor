import * as React from 'react';
import { renderWithQuery } from 'test-utils';
import { __useNavigateToDocument as useNavigateToDocument } from '@elementor/editor-documents';
import { fireEvent, screen, waitFor } from '@testing-library/react';

import { createPopupsContentType } from '../../../../../__tests__/content-type-fixtures';
import { registerSiteContentType, resetSiteContentTypes } from '../../../../../content-types';
import { PostListContextProvider } from '../../../../../contexts/post-list-context';
import { type Post } from '../../../../../types';
import ListItemView from '../list-item-view';
import {
	injectIntoSiteContentListItemActions,
	type SiteContentListItemActionsProps,
} from '../site-content-list-item-actions-location';

jest.mock( '@elementor/editor-documents', () => ( {
	__useActiveDocument: jest.fn( () => null ),
	__useNavigateToDocument: jest.fn(),
} ) );

const AngieMarker = () => <button type="button">Angie marker</button>;

const pagePost: Post = {
	id: 1,
	title: { rendered: 'Test Page' },
	status: 'publish',
	type: 'page',
	link: 'https://example.local/test-page',
	user_can: { edit: true, delete: true },
};

const postPost: Post = {
	...pagePost,
	id: 2,
	type: 'post',
	title: { rendered: 'Test Post' },
};

const readOnlyPost: Post = {
	...pagePost,
	id: 3,
	user_can: { edit: false, delete: false },
};

describe( 'ListItemView', () => {
	afterEach( () => {
		const { __useActiveDocument } = jest.requireMock( '@elementor/editor-documents' );
		__useActiveDocument.mockReturnValue( null );
		jest.clearAllMocks();
	} );

	it( 'passes the live active document title into the list item action slot', () => {
		const { __useActiveDocument } = jest.requireMock( '@elementor/editor-documents' );
		__useActiveDocument.mockReturnValue( {
			id: pagePost.id,
			status: { value: 'publish' },
			title: 'Renamed in editor',
		} );

		const TitleProbe = ( { title }: SiteContentListItemActionsProps ) => (
			<button aria-label={ `Slot title ${ title }` } type="button" />
		);

		injectIntoSiteContentListItemActions( { id: 'title-probe', component: TitleProbe } );

		renderWithQuery(
			<PostListContextProvider type="page" setError={ () => {} }>
				<ListItemView post={ pagePost } />
			</PostListContextProvider>
		);

		expect( screen.getByRole( 'button', { name: 'Slot title Renamed in editor' } ) ).toBeInTheDocument();
	} );

	it( 'shows Angie and homepage icons together on the active homepage row', () => {
		const { __useActiveDocument } = jest.requireMock( '@elementor/editor-documents' );
		__useActiveDocument.mockReturnValue( { id: pagePost.id, status: { value: 'publish' }, title: 'Test Page' } );

		injectIntoSiteContentListItemActions( { id: 'test-angie', component: AngieMarker } );

		renderWithQuery(
			<PostListContextProvider type="page" setError={ () => {} }>
				<ListItemView post={ { ...pagePost, isHome: true } } />
			</PostListContextProvider>
		);

		expect( screen.getByRole( 'button', { name: 'Angie marker' } ) ).toBeInTheDocument();
		expect( screen.getByRole( 'button', { name: 'Homepage' } ) ).toBeInTheDocument();
	} );

	it( 'shows the homepage icon in the leading secondary slot when the row is not active', () => {
		renderWithQuery(
			<PostListContextProvider type="page" setError={ () => {} }>
				<ListItemView post={ { ...pagePost, isHome: true } } />
			</PostListContextProvider>
		);

		expect( screen.getByRole( 'button', { name: 'Homepage' } ) ).toBeInTheDocument();
	} );

	it( 'renders list item action slot only for the active editable row', () => {
		const { __useActiveDocument } = jest.requireMock( '@elementor/editor-documents' );
		__useActiveDocument.mockReturnValue( { id: pagePost.id, status: { value: 'publish' }, title: 'Test Page' } );

		injectIntoSiteContentListItemActions( { id: 'test-angie', component: AngieMarker } );

		renderWithQuery(
			<PostListContextProvider type="page" setError={ () => {} }>
				<>
					<ListItemView post={ pagePost } />
					<ListItemView post={ { ...pagePost, id: 99, title: { rendered: 'Other' } } } />
				</>
			</PostListContextProvider>
		);

		expect( screen.getAllByRole( 'button', { name: 'Angie marker' } ) ).toHaveLength( 1 );
	} );

	it( 'closes the actions menu when the Delete dialog opens', async () => {
		renderWithQuery(
			<PostListContextProvider type="page" setError={ () => {} }>
				<ListItemView post={ pagePost } />
			</PostListContextProvider>
		);

		fireEvent.click( screen.getByRole( 'button', { name: 'More actions' } ) );
		fireEvent.click( screen.getByRole( 'menuitem', { name: 'Delete' } ) );

		expect( screen.getByText( 'Delete "Test Page"?' ) ).toBeInTheDocument();

		await waitFor( () => {
			expect( screen.queryByRole( 'menuitem', { name: 'Delete' } ) ).not.toBeInTheDocument();
		} );
	} );

	it( 'closes the actions menu when the permanent delete dialog opens', async () => {
		renderWithQuery(
			<PostListContextProvider type="page" setError={ () => {} }>
				<ListItemView post={ { ...pagePost, status: 'trash' } } />
			</PostListContextProvider>
		);

		fireEvent.click( screen.getByRole( 'button', { name: 'More actions' } ) );
		fireEvent.click( screen.getByRole( 'menuitem', { name: 'Delete permanently' } ) );

		expect( screen.getByText( 'Delete "Test Page" permanently?' ) ).toBeInTheDocument();

		await waitFor( () => {
			expect( screen.queryByRole( 'menuitem', { name: 'Restore' } ) ).not.toBeInTheDocument();
		} );
	} );

	it( 'omits Set as homepage for post type', () => {
		renderWithQuery(
			<PostListContextProvider type="post" setError={ () => {} }>
				<ListItemView post={ postPost } />
			</PostListContextProvider>
		);

		fireEvent.click( screen.getByRole( 'button', { name: 'More actions' } ) );

		expect( screen.queryByRole( 'menuitem', { name: 'Set as homepage' } ) ).not.toBeInTheDocument();
		expect( screen.getByRole( 'menuitem', { name: 'View Post' } ) ).toBeInTheDocument();
	} );

	it( 'opens actions menu when user cannot edit the row', () => {
		renderWithQuery(
			<PostListContextProvider type="page" setError={ () => {} }>
				<ListItemView post={ readOnlyPost } />
			</PostListContextProvider>
		);

		fireEvent.click( screen.getByRole( 'button', { name: 'More actions' } ) );

		expect( screen.getByRole( 'menuitem', { name: 'View Page' } ) ).toBeInTheDocument();
	} );

	it( 'shows restore and permanent delete for trashed items', () => {
		const trashedPost: Post = {
			...pagePost,
			status: 'trash',
		};

		renderWithQuery(
			<PostListContextProvider type="page" setError={ () => {} }>
				<ListItemView post={ trashedPost } />
			</PostListContextProvider>
		);

		fireEvent.click( screen.getByRole( 'button', { name: 'More actions' } ) );

		expect( screen.getByRole( 'menuitem', { name: /Restore/i } ) ).toBeInTheDocument();
		expect( screen.getByRole( 'menuitem', { name: 'Delete permanently' } ) ).toBeInTheDocument();
		expect( screen.queryByRole( 'menuitem', { name: 'Rename' } ) ).not.toBeInTheDocument();
		expect( screen.queryByRole( 'menuitem', { name: 'Delete' } ) ).not.toBeInTheDocument();
		expect( screen.queryByRole( 'menuitem', { name: 'View Page' } ) ).not.toBeInTheDocument();
	} );

	it( 'does not navigate when the row is in trash', () => {
		const navigateToDocument = jest.fn();
		jest.mocked( useNavigateToDocument ).mockReturnValue( navigateToDocument );

		const trashedPost: Post = {
			...pagePost,
			status: 'trash',
		};

		renderWithQuery(
			<PostListContextProvider type="page" setError={ () => {} }>
				<ListItemView post={ trashedPost } />
			</PostListContextProvider>
		);

		const rowButtons = screen.getAllByRole( 'button' );
		fireEvent.click( rowButtons[ 0 ] );

		expect( navigateToDocument ).not.toHaveBeenCalled();
	} );

	it( 'navigates when the row is editable', () => {
		const navigateToDocument = jest.fn();
		jest.mocked( useNavigateToDocument ).mockReturnValue( navigateToDocument );

		renderWithQuery(
			<PostListContextProvider type="page" setError={ () => {} }>
				<ListItemView post={ pagePost } />
			</PostListContextProvider>
		);

		fireEvent.click( screen.getByText( 'Test Page' ) );

		expect( navigateToDocument ).toHaveBeenCalledWith( pagePost.id, { shouldNavigateToDefaultRoute: false } );
	} );

	it( 'closes the actions menu on Escape and keeps the panel shortcut from running', async () => {
		// Arrange.
		const globalShortcut = jest.fn();
		document.addEventListener( 'keydown', globalShortcut );

		renderWithQuery(
			<PostListContextProvider type="page" setError={ () => {} }>
				<ListItemView post={ pagePost } />
			</PostListContextProvider>
		);

		fireEvent.click( screen.getByRole( 'button', { name: 'More actions' } ) );
		expect( screen.getByRole( 'menuitem', { name: 'Rename' } ) ).toBeInTheDocument();

		// Act.
		fireEvent.keyDown( document.body, { key: 'Escape' } );

		// Assert.
		await waitFor( () => {
			expect( screen.queryByRole( 'menuitem', { name: 'Rename' } ) ).not.toBeInTheDocument();
		} );
		expect( globalShortcut ).not.toHaveBeenCalled();

		document.removeEventListener( 'keydown', globalShortcut );
	} );

	it( 'renders a registered content type row menu without console errors', () => {
		// Arrange.
		registerSiteContentType( createPopupsContentType() );
		const consoleError = jest.spyOn( console, 'error' ).mockImplementation( () => {} );
		const popup: Post = { ...pagePost, id: 4, type: 'popups', title: { rendered: 'Test Popup' } };

		renderWithQuery(
			<PostListContextProvider type="popups" setError={ () => {} }>
				<ListItemView post={ popup } />
			</PostListContextProvider>
		);

		// Act.
		fireEvent.click( screen.getByRole( 'button', { name: 'More actions' } ) );

		// Assert.
		expect( screen.getByRole( 'menuitem', { name: 'Delete' } ) ).toBeInTheDocument();
		expect( screen.queryByRole( 'menuitem', { name: 'View' } ) ).not.toBeInTheDocument();
		expect( consoleError ).not.toHaveBeenCalled();

		consoleError.mockRestore();
		resetSiteContentTypes();
	} );
} );
