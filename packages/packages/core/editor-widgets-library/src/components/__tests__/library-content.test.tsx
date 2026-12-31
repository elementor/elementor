import * as React from 'react';
import { renderWithQuery } from 'test-utils';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';

import { createLibraryWidget } from '../../__tests__/create-library-widget';
import { mockLibraryRequest } from '../../__tests__/mock-library-request';
import { LibraryContent } from '../library-content';

jest.mock( '@elementor/editor-current-user', () => ( {
	useCurrentUserCapabilities: () => ( { isAdmin: true, capabilities: [ 'manage_options' ] } ),
} ) );

const pricing = createLibraryWidget( {
	images: [ 'https://example.com/pricing/cover.webp', 'https://example.com/pricing/second.webp' ],
} );
const accordion = createLibraryWidget( {
	id: 'accordion',
	title: 'Accordion',
	description: 'Collapsible items',
	keywords: [ 'faq' ],
	categories: [ 'Content' ],
	added_at: '2026-12-01',
} );

const getCardTitles = () =>
	screen.getAllByRole( 'button', { description: /./ } ).map( ( { textContent } ) => textContent );

const openSearch = () => fireEvent.click( screen.getByRole( 'button', { name: 'Search' } ) );

const search = ( value: string ) =>
	fireEvent.change( screen.getByRole( 'textbox', { name: 'Search widgets' } ), {
		target: { value },
	} );

describe( 'LibraryContent', () => {
	it( 'should show a loading screen until the widgets arrive', async () => {
		// Arrange.
		mockLibraryRequest().resolveWith( [ pricing ] );

		// Act.
		renderWithQuery( <LibraryContent /> );

		// Assert.
		expect( screen.getByRole( 'status', { name: 'Loading widgets' } ) ).toBeInTheDocument();
		expect( await screen.findByRole( 'button', { name: 'Pricing card' } ) ).toBeInTheDocument();
		expect( screen.queryByRole( 'status', { name: 'Loading widgets' } ) ).not.toBeInTheDocument();
	} );

	it( 'should request the library route', async () => {
		// Arrange.
		const { get, resolveWith } = mockLibraryRequest();
		resolveWith( [ pricing ] );

		// Act.
		renderWithQuery( <LibraryContent /> );
		await screen.findByRole( 'button', { name: 'Pricing card' } );

		// Assert.
		expect( get ).toHaveBeenCalledTimes( 1 );
		expect( get ).toHaveBeenCalledWith( 'elementor/v1/widgets-library' );
	} );

	it( 'should show the empty screen without a search when the library has no widgets', async () => {
		// Arrange.
		mockLibraryRequest().resolveWith( [] );

		// Act.
		renderWithQuery( <LibraryContent /> );

		// Assert.
		expect( await screen.findByText( 'No widgets yet' ) ).toBeInTheDocument();
		expect( screen.queryByRole( 'textbox' ) ).not.toBeInTheDocument();
	} );

	it( 'should show the error screen and load the widgets on retry', async () => {
		// Arrange.
		const { get, reject, resolveWith } = mockLibraryRequest();
		reject();
		resolveWith( [ pricing ] );
		renderWithQuery( <LibraryContent /> );
		const retryButton = await screen.findByRole( 'button', { name: 'Try again' } );
		expect( screen.getByRole( 'alert' ) ).toBeInTheDocument();
		expect( get ).toHaveBeenCalledTimes( 1 );

		// Act.
		fireEvent.click( retryButton );

		// Assert.
		expect( await screen.findByRole( 'button', { name: 'Pricing card' } ) ).toBeInTheDocument();
		expect( screen.queryByRole( 'alert' ) ).not.toBeInTheDocument();
		expect( get ).toHaveBeenCalledTimes( 2 );
		expect( get ).toHaveBeenLastCalledWith( 'elementor/v1/widgets-library', { params: { retry: true } } );
	} );

	it( 'should replace the retry button with the loading screen while retrying', async () => {
		// Arrange.
		const { get, reject } = mockLibraryRequest();
		reject();
		get.mockReturnValueOnce( new Promise( () => {} ) );
		renderWithQuery( <LibraryContent /> );

		// Act.
		fireEvent.click( await screen.findByRole( 'button', { name: 'Try again' } ) );

		// Assert.
		expect( await screen.findByRole( 'status', { name: 'Loading widgets' } ) ).toBeInTheDocument();
		expect( screen.queryByRole( 'button', { name: 'Try again' } ) ).not.toBeInTheDocument();
	} );

	it( 'should show the error screen again when the retry fails', async () => {
		// Arrange.
		const { get, reject } = mockLibraryRequest();
		reject();
		reject();
		renderWithQuery( <LibraryContent /> );

		// Act.
		fireEvent.click( await screen.findByRole( 'button', { name: 'Try again' } ) );

		// Assert.
		await waitFor( () => expect( get ).toHaveBeenCalledTimes( 2 ) );
		expect( await screen.findByRole( 'button', { name: 'Try again' } ) ).toBeInTheDocument();
	} );

	it( 'should filter the cards, and restore them when the search is cleared', async () => {
		// Arrange.
		mockLibraryRequest().resolveWith( [ pricing, accordion ] );
		renderWithQuery( <LibraryContent /> );
		await screen.findByRole( 'button', { name: 'Pricing card' } );
		openSearch();

		// Act.
		search( 'faq' );

		// Assert.
		expect( screen.getByRole( 'button', { name: 'Accordion' } ) ).toBeInTheDocument();
		expect( screen.queryByRole( 'button', { name: 'Pricing card' } ) ).not.toBeInTheDocument();

		// Act.
		search( 'nothing like this' );

		// Assert.
		expect( screen.getByText( 'Sorry, nothing matched' ) ).toBeInTheDocument();

		// Act.
		fireEvent.click( screen.getByRole( 'button', { name: 'Clear & try again' } ) );

		// Assert.
		expect( screen.getByRole( 'button', { name: 'Accordion' } ) ).toBeInTheDocument();
		expect( screen.getByRole( 'button', { name: 'Pricing card' } ) ).toBeInTheDocument();
	} );

	it( 'should show the widgets of the selected category, together with the search', async () => {
		// Arrange.
		const team = createLibraryWidget( { id: 'team', title: 'Team card', categories: [ 'Cards', 'Content' ] } );
		mockLibraryRequest().resolveWith( [ pricing, accordion, team ] );
		renderWithQuery( <LibraryContent /> );
		await screen.findByRole( 'button', { name: 'Pricing card' } );
		expect( screen.getByRole( 'button', { name: 'All 3' } ) ).toHaveAttribute( 'aria-pressed', 'true' );
		expect( screen.getByRole( 'button', { name: 'Cards 2' } ) ).toHaveAttribute( 'aria-pressed', 'false' );

		// Act.
		fireEvent.click( screen.getByRole( 'button', { name: 'Content 2' } ) );

		// Assert.
		expect( screen.getByRole( 'button', { name: 'Content 2' } ) ).toHaveAttribute( 'aria-pressed', 'true' );
		expect( screen.getByRole( 'button', { name: 'Accordion' } ) ).toBeInTheDocument();
		expect( screen.getByRole( 'button', { name: 'Team card' } ) ).toBeInTheDocument();
		expect( screen.queryByRole( 'button', { name: 'Pricing card' } ) ).not.toBeInTheDocument();

		// Act.
		openSearch();
		search( 'faq' );

		// Assert.
		expect( screen.queryByRole( 'button', { name: 'Team card' } ) ).not.toBeInTheDocument();

		// Act.
		search( '' );
		fireEvent.click( screen.getByRole( 'button', { name: 'All 3' } ) );

		// Assert.
		expect( screen.getByRole( 'button', { name: 'Pricing card' } ) ).toBeInTheDocument();
	} );

	it( 'should open the import dialog from a card without opening its page', async () => {
		// Arrange.
		mockLibraryRequest().resolveWith( [ pricing, accordion ] );
		renderWithQuery( <LibraryContent /> );

		// Act.
		fireEvent.click( await screen.findByRole( 'button', { name: 'Import to site Accordion' } ) );

		// Assert.
		const dialog = screen.getByRole( 'dialog', { name: 'Add this widget to your site?' } );
		expect( within( dialog ).getByText( 'Collapsible items' ) ).toBeInTheDocument();

		// Act.
		fireEvent.click( within( dialog ).getByRole( 'button', { name: 'Cancel' } ) );

		// Assert.
		expect( screen.queryByRole( 'dialog' ) ).not.toBeInTheDocument();
		expect( screen.getByRole( 'button', { name: 'Accordion' } ) ).toBeInTheDocument();
	} );

	it( 'should open a related widget at the top and return to the card that was opened first', async () => {
		// Arrange.
		mockLibraryRequest().resolveWith( [ pricing, accordion ] );
		renderWithQuery( <LibraryContent /> );
		const card = await screen.findByRole( 'button', { name: 'Pricing card' } );
		screen.getByRole( 'region', { name: 'Library content' } ).scrollTop = 420;
		fireEvent.click( card );
		screen.getByRole( 'region', { name: 'Library content' } ).scrollTop = 300;

		// Act.
		fireEvent.click( screen.getByRole( 'button', { name: 'Accordion' } ) );

		// Assert.
		expect( screen.getByRole( 'heading', { name: 'Accordion' } ) ).toBeInTheDocument();
		expect( screen.getByRole( 'region', { name: 'Library content' } ).scrollTop ).toBe( 0 );

		// Act.
		fireEvent.click( screen.getByRole( 'button', { name: 'Widgets library' } ) );

		// Assert.
		expect( screen.getByRole( 'button', { name: 'Pricing card' } ) ).toHaveFocus();
		expect( screen.getByRole( 'region', { name: 'Library content' } ).scrollTop ).toBe( 420 );
	} );

	it( 'should list the newest first, and by name when selected', async () => {
		// Arrange.
		mockLibraryRequest().resolveWith( [ accordion, pricing ] );
		renderWithQuery( <LibraryContent /> );
		await screen.findByRole( 'button', { name: 'Pricing card' } );
		expect( getCardTitles() ).toEqual( [
			expect.stringContaining( 'Pricing card' ),
			expect.stringContaining( 'Accordion' ),
		] );

		// Act.
		fireEvent.click( screen.getByRole( 'button', { name: 'Sort by: Newest' } ) );
		fireEvent.click( screen.getByRole( 'menuitem', { name: 'Name' } ) );

		// Assert.
		await waitFor( () => expect( screen.queryByRole( 'listbox' ) ).not.toBeInTheDocument() );
		expect( getCardTitles() ).toEqual( [
			expect.stringContaining( 'Accordion' ),
			expect.stringContaining( 'Pricing card' ),
		] );
	} );

	it( 'should open the widget page and return to the same search and card', async () => {
		// Arrange.
		mockLibraryRequest().resolveWith( [ pricing, accordion ] );
		renderWithQuery( <LibraryContent /> );
		await screen.findByRole( 'button', { name: 'Pricing card' } );
		openSearch();
		search( 'pricing' );

		// Act.
		fireEvent.click( screen.getByRole( 'button', { name: 'Pricing card' } ) );

		// Assert.
		expect( screen.getByRole( 'heading', { name: 'Pricing card' } ) ).toBeInTheDocument();
		expect( screen.getByText( 'A plan with a price' ) ).toBeInTheDocument();
		expect( screen.getByRole( 'button', { name: 'Widgets library' } ) ).toHaveFocus();
		expect( screen.queryByRole( 'textbox' ) ).not.toBeInTheDocument();

		// Act.
		fireEvent.click( screen.getByRole( 'button', { name: 'Widgets library' } ) );

		// Assert.
		expect( screen.getByRole( 'textbox', { name: 'Search widgets' } ) ).toHaveValue( 'pricing' );
		expect( screen.getByRole( 'button', { name: 'Pricing card' } ) ).toHaveFocus();
	} );

	it( 'should return to the same scroll position', async () => {
		// Arrange.
		mockLibraryRequest().resolveWith( [ pricing, accordion ] );
		renderWithQuery( <LibraryContent /> );
		const card = await screen.findByRole( 'button', { name: 'Pricing card' } );
		screen.getByRole( 'region', { name: 'Library content' } ).scrollTop = 420;

		// Act.
		fireEvent.click( card );

		// Assert.
		expect( screen.getByRole( 'region', { name: 'Library content' } ).scrollTop ).toBe( 0 );

		// Act.
		fireEvent.click( screen.getByRole( 'button', { name: 'Widgets library' } ) );

		// Assert.
		expect( screen.getByRole( 'region', { name: 'Library content' } ).scrollTop ).toBe( 420 );
	} );

	it( 'should close the search when it is left empty', async () => {
		// Arrange.
		mockLibraryRequest().resolveWith( [ pricing ] );
		renderWithQuery( <LibraryContent /> );
		await screen.findByRole( 'button', { name: 'Pricing card' } );

		// Act.
		openSearch();

		// Assert.
		const input = screen.getByRole( 'textbox', { name: 'Search widgets' } );
		expect( input ).toHaveFocus();

		// Act.
		search( 'pricing' );
		fireEvent.blur( input );

		// Assert.
		expect( input ).toBeInTheDocument();

		// Act.
		search( '' );
		fireEvent.blur( input );

		// Assert.
		expect( screen.getByRole( 'button', { name: 'Search' } ) ).toBeInTheDocument();
	} );

	it( 'should keep the focus in the search when a visited card is filtered back in', async () => {
		// Arrange.
		mockLibraryRequest().resolveWith( [ pricing, accordion ] );
		renderWithQuery( <LibraryContent /> );
		fireEvent.click( await screen.findByRole( 'button', { name: 'Pricing card' } ) );
		fireEvent.click( screen.getByRole( 'button', { name: 'Widgets library' } ) );
		openSearch();

		// Act.
		search( 'faq' );
		search( '' );

		// Assert.
		expect( screen.getByRole( 'button', { name: 'Pricing card' } ) ).toBeInTheDocument();
		expect( screen.getByRole( 'textbox', { name: 'Search widgets' } ) ).toHaveFocus();
	} );
} );
