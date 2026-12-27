import * as React from 'react';
import { renderWithQuery } from 'test-utils';
import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { createPopupsContentType } from '../../../__tests__/content-type-fixtures';
import { registerSiteContentType, resetSiteContentTypes } from '../../../content-types';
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
		resetSiteContentTypes();
	} );

	it( 'is disabled for pages when the user cannot create pages', () => {
		// Arrange.
		mockUserCapabilities( { edit_pages: false, edit_posts: true } );

		// Act.
		renderWithQuery(
			<PostListContextProvider type="page" setError={ () => {} }>
				<SectionAddButton onCreate={ jest.fn() } />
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
				<SectionAddButton onCreate={ jest.fn() } />
			</PostListContextProvider>
		);

		// Assert.
		expect( screen.getByRole( 'button', { name: 'New Post' } ) ).toBeDisabled();
	} );

	it( 'runs onBeforeCreate and onCreate when the user can create', () => {
		// Arrange.
		mockUserCapabilities( { edit_pages: true } );
		const onBeforeCreate = jest.fn();
		const onCreate = jest.fn();

		renderWithQuery(
			<PostListContextProvider type="page" setError={ () => {} }>
				<SectionAddButton onBeforeCreate={ onBeforeCreate } onCreate={ onCreate } />
			</PostListContextProvider>
		);

		// Act.
		fireEvent.click( screen.getByRole( 'button', { name: 'New Page' } ) );

		// Assert.
		expect( onBeforeCreate ).toHaveBeenCalledTimes( 1 );
		expect( onCreate ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'shows the promotion instead of creating when the type is locked', () => {
		// Arrange.
		mockUserCapabilities( { edit_posts: true } );
		registerSiteContentType(
			createPopupsContentType( {
				isCreateLocked: () => true,
				createPromotion: {
					title: 'Popups',
					content: 'Upgrade to create popups.',
					trackingTargetName: 'popups',
					upgradeUrl: 'https://example.com/upgrade',
				},
			} )
		);
		const onCreate = jest.fn();

		renderWithQuery(
			<PostListContextProvider type="popups" setError={ () => {} }>
				<SectionAddButton onCreate={ onCreate } />
			</PostListContextProvider>
		);

		// Act.
		fireEvent.click( screen.getByRole( 'button', { name: 'New Popup' } ) );

		// Assert.
		expect( onCreate ).not.toHaveBeenCalled();
		expect( screen.getByText( 'Upgrade to create popups.' ) ).toBeInTheDocument();
	} );

	it.each( [ '{Enter}', ' ' ] )(
		'opens the promotion from the keyboard (%s) when the type is locked',
		async ( key ) => {
			// Arrange.
			const user = userEvent.setup();
			mockUserCapabilities( { edit_posts: true } );
			registerLockedPopups();
			const onCreate = jest.fn();

			renderWithQuery(
				<PostListContextProvider type="popups" setError={ () => {} }>
					<SectionAddButton onCreate={ onCreate } />
				</PostListContextProvider>
			);

			// Act.
			await user.tab();
			await user.keyboard( key );

			// Assert.
			expect( screen.getByRole( 'button', { name: 'New Popup' } ) ).toHaveFocus();
			expect( onCreate ).not.toHaveBeenCalled();
			expect( screen.getByText( 'Upgrade to create popups.' ) ).toBeInTheDocument();
		}
	);
} );

function registerLockedPopups() {
	registerSiteContentType(
		createPopupsContentType( {
			isCreateLocked: () => true,
			createPromotion: {
				title: 'Popups',
				content: 'Upgrade to create popups.',
				trackingTargetName: 'popups',
				upgradeUrl: 'https://example.com/upgrade',
			},
		} )
	);
}
