import * as React from 'react';
import { renderWithQuery } from 'test-utils';
import { screen } from '@testing-library/react';

import { createPopupsContentType } from '../../../../../__tests__/content-type-fixtures';
import { registerSiteContentType, resetSiteContentTypes } from '../../../../../content-types';
import { PostListContextProvider } from '../../../../../contexts/post-list-context';
import useUser from '../../../../../hooks/use-user';
import { type Post } from '../../../../../types';
import Duplicate from '../duplicate';

jest.mock( '../../../../../hooks/use-user' );

const popup: Post = {
	id: 5,
	link: 'https://example.local/popup',
	status: 'publish',
	title: { rendered: 'My popup' },
	type: 'popups',
	user_can: { delete: true, edit: true },
};

const mockUserCapabilities = ( capabilities: Record< string, boolean > ) => {
	jest.mocked( useUser ).mockReturnValue( {
		isLoading: false,
		data: { capabilities },
	} as unknown as ReturnType< typeof useUser > );
};

const renderDuplicate = () => {
	renderWithQuery(
		<PostListContextProvider type="popups" setError={ () => {} }>
			<Duplicate post={ popup } popupState={ { close: jest.fn() } as never } />
		</PostListContextProvider>
	);
};

describe( 'Duplicate', () => {
	afterEach( () => {
		jest.clearAllMocks();
		resetSiteContentTypes();
	} );

	it( 'is disabled for a content type whose create is locked', () => {
		mockUserCapabilities( { edit_posts: true, manage_options: true } );
		registerSiteContentType( createPopupsContentType( { isCreateLocked: () => true } ) );

		renderDuplicate();

		expect( screen.getByRole( 'menuitem', { name: /Duplicate/ } ) ).toHaveAttribute( 'aria-disabled', 'true' );
	} );

	it( 'is enabled for an unlocked content type the user can create', () => {
		mockUserCapabilities( { edit_posts: true, manage_options: true } );
		registerSiteContentType( createPopupsContentType( { isCreateLocked: () => false } ) );

		renderDuplicate();

		expect( screen.getByRole( 'menuitem', { name: /Duplicate/ } ) ).not.toHaveAttribute( 'aria-disabled', 'true' );
	} );
} );
