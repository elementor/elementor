import * as React from 'react';
import { renderWithQuery } from 'test-utils';
import { dismissNotification, notify } from '@elementor/editor-notifications';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';

import { createLibraryWidget } from '../../__tests__/create-library-widget';
import { mockLibraryRequest } from '../../__tests__/mock-library-request';
import { openLibrary } from '../../library-open-state';
import { importWidget } from '../../utils/import-widget';
import { LibraryDialog } from '../library-dialog';

jest.mock( '@elementor/editor-current-user', () => ( {
	useCurrentUserCapabilities: () => ( { isAdmin: true, capabilities: [ 'manage_options' ] } ),
} ) );

jest.mock( '@elementor/editor-notifications', () => ( { dismissNotification: jest.fn(), notify: jest.fn() } ) );

jest.mock( '../../utils/import-widget', () => ( { importWidget: jest.fn() } ) );

const FINDER_OPEN_PANEL_EVENT = 'elementor/finder/open-panel';

const pricing = createLibraryWidget();
const accordion = createLibraryWidget( { id: 'accordion', title: 'Accordion', categories: [ 'Content' ] } );

const mockPendingImport = () => {
	let finish = () => {};
	let fail = () => {};

	jest.mocked( importWidget ).mockReturnValueOnce(
		new Promise( ( resolve, reject ) => {
			finish = resolve;
			fail = () => reject( new Error( 'Import failed' ) );
		} )
	);

	return { finish: () => act( async () => finish() ), fail: () => act( async () => fail() ) };
};

const renderLibrary = async () => {
	mockLibraryRequest().resolveWith( [ pricing, accordion ] );
	renderWithQuery( <LibraryDialog /> );
	act( () => openLibrary() );
	await screen.findByRole( 'button', { name: 'Pricing card' } );
};

const getButton = ( name: string ) => screen.getByRole( 'button', { name } );

describe( 'import flow', () => {
	afterEach( () => {
		jest.restoreAllMocks();
	} );

	it( 'should import from a card without a dialog, and show a toast', async () => {
		// Arrange.
		const { finish } = mockPendingImport();
		await renderLibrary();

		// Act.
		fireEvent.click( getButton( 'Import to site Pricing card' ) );

		// Assert.
		expect( getButton( 'Importing Pricing card' ) ).toBeInTheDocument();
		expect( screen.getAllByRole( 'dialog' ) ).toHaveLength( 1 );
		expect( importWidget ).toHaveBeenCalledWith( 'pricing-card' );
		expect( notify ).not.toHaveBeenCalled();

		// Act.
		await finish();

		// Assert.
		expect( getButton( 'Imported Pricing card' ) ).toBeInTheDocument();
		expect( getButton( 'Import to site Accordion' ) ).toBeInTheDocument();
		expect( notify ).toHaveBeenCalledWith(
			expect.objectContaining( { type: 'success', message: 'Pricing card was added to My widgets' } )
		);
	} );

	it( 'should import several widgets at once', async () => {
		// Arrange.
		const pricingImport = mockPendingImport();
		const accordionImport = mockPendingImport();
		await renderLibrary();

		// Act.
		fireEvent.click( getButton( 'Import to site Pricing card' ) );
		fireEvent.click( getButton( 'Import to site Accordion' ) );
		await accordionImport.finish();

		// Assert.
		expect( getButton( 'Importing Pricing card' ) ).toBeInTheDocument();
		expect( getButton( 'Imported Accordion' ) ).toBeInTheDocument();

		// Act.
		await pricingImport.finish();

		// Assert.
		expect( getButton( 'Imported Pricing card' ) ).toBeInTheDocument();
		expect( getButton( 'Imported Accordion' ) ).toBeInTheDocument();
	} );

	it( 'should show the same status on the card and on the widget page', async () => {
		// Arrange.
		const { finish } = mockPendingImport();
		await renderLibrary();
		fireEvent.click( getButton( 'Import to site Pricing card' ) );

		// Act.
		fireEvent.click( getButton( 'Pricing card' ) );

		// Assert.
		expect( getButton( 'Importing' ) ).toBeInTheDocument();

		// Act.
		await finish();

		// Assert.
		expect( getButton( 'Imported' ) ).toBeInTheDocument();
	} );

	it( 'should let the user try again when the import fails', async () => {
		// Arrange.
		const { fail } = mockPendingImport();
		await renderLibrary();
		fireEvent.click( getButton( 'Import to site Pricing card' ) );

		// Act.
		await fail();

		// Assert.
		expect( getButton( 'Import to site Pricing card' ) ).toBeInTheDocument();
		expect( notify ).toHaveBeenCalledTimes( 1 );
		expect( notify ).toHaveBeenCalledWith(
			expect.objectContaining( { type: 'error', message: 'Pricing card could not be added. Try again.' } )
		);
	} );

	it( 'should close the library and show My widgets from the toast', async () => {
		// Arrange.
		const { finish } = mockPendingImport();
		await renderLibrary();
		fireEvent.click( getButton( 'Import to site Pricing card' ) );
		await finish();
		const onOpenPanel = jest.fn();
		window.addEventListener( FINDER_OPEN_PANEL_EVENT, onOpenPanel );
		const [ { id, additionalActionProps } ] = jest.mocked( notify ).mock.calls[ 0 ];

		// Act.
		act( () => additionalActionProps?.[ 0 ].onClick?.( {} as React.MouseEvent< HTMLButtonElement > ) );
		window.removeEventListener( FINDER_OPEN_PANEL_EVENT, onOpenPanel );

		// Assert.
		expect( additionalActionProps ).toEqual( [ expect.objectContaining( { children: 'Show in My widgets' } ) ] );
		expect( dismissNotification ).toHaveBeenCalledWith( id );
		expect( onOpenPanel ).toHaveBeenCalledWith( expect.objectContaining( { detail: { panel: 'my-widgets' } } ) );
		await waitFor( () => expect( screen.queryByRole( 'dialog' ) ).not.toBeInTheDocument() );
	} );
} );
