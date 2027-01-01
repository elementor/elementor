import * as React from 'react';
import { renderWithQuery } from 'test-utils';
import { injectIntoTop } from '@elementor/editor';
import { ElementsTabActionsSlot, MyWidgetsTabActionsSlot } from '@elementor/editor-elements-panel';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';

import { init } from '../init';
import { createLibraryWidget } from './create-library-widget';
import { mockLibraryRequest } from './mock-library-request';

jest.mock( '@elementor/editor', () => ( { injectIntoTop: jest.fn() } ) );

jest.mock( '@elementor/editor-current-user', () => ( {
	useCurrentUserCapabilities: () => ( { isAdmin: true, capabilities: [ 'manage_options' ] } ),
} ) );

const entryPoints = [
	{ tab: 'Elements', Slot: ElementsTabActionsSlot },
	{ tab: 'My Widgets', Slot: MyWidgetsTabActionsSlot },
];

const renderEditor = ( Slot: React.ComponentType ) => {
	init();

	const [ { component: TopComponent } ] = jest.mocked( injectIntoTop ).mock.calls[ 0 ];

	renderWithQuery(
		<>
			<Slot />
			<TopComponent />
		</>
	);
};

const getOpener = () => screen.getByRole( 'button', { name: 'Open library' } );

describe( 'init', () => {
	it.each( entryPoints )( 'should render nothing in the $tab tab before init', ( { Slot } ) => {
		// Act.
		const { container } = renderWithQuery( <Slot /> );

		// Assert.
		expect( container ).toBeEmptyDOMElement();
	} );

	it.each( entryPoints )( 'should request the widgets only once opened from the $tab tab', async ( { Slot } ) => {
		// Arrange.
		const { get, resolveWith } = mockLibraryRequest();
		resolveWith( [ createLibraryWidget() ] );
		renderEditor( Slot );
		const opener = getOpener();
		act( () => opener.focus() );
		expect( get ).not.toHaveBeenCalled();
		expect( screen.queryByRole( 'dialog' ) ).not.toBeInTheDocument();

		// Act.
		fireEvent.click( opener );

		// Assert.
		expect( screen.getByRole( 'dialog', { name: 'Widgets library' } ) ).toBeInTheDocument();
		expect( await screen.findByRole( 'button', { name: 'Pricing card' } ) ).toBeInTheDocument();
		expect( get ).toHaveBeenCalledTimes( 1 );

		// Act.
		fireEvent.click( screen.getByRole( 'button', { name: 'Close' } ) );

		// Assert.
		await waitFor( () => expect( screen.queryByRole( 'dialog' ) ).not.toBeInTheDocument() );
		expect( opener ).toHaveFocus();
	} );

	it.each( entryPoints )( 'should close on Escape when opened from the $tab tab', async ( { Slot } ) => {
		// Arrange.
		mockLibraryRequest().resolveWith( [ createLibraryWidget() ] );
		renderEditor( Slot );
		const opener = getOpener();
		act( () => opener.focus() );
		fireEvent.click( opener );
		await screen.findByRole( 'button', { name: 'Pricing card' } );

		// Act.
		fireEvent.keyDown( screen.getByRole( 'dialog' ), { key: 'Escape' } );

		// Assert.
		await waitFor( () => expect( screen.queryByRole( 'dialog' ) ).not.toBeInTheDocument() );
		expect( opener ).toHaveFocus();
	} );

	it( 'should open from the button of the classic panel', async () => {
		// Arrange.
		mockLibraryRequest().resolveWith( [ createLibraryWidget() ] );
		renderEditor( () => (
			<button data-widgets-library-open>
				<span>Classic panel button</span>
			</button>
		) );

		// Act.
		fireEvent.click( screen.getByText( 'Classic panel button' ) );

		// Assert.
		expect( screen.getByRole( 'dialog', { name: 'Widgets library' } ) ).toBeInTheDocument();
		expect( await screen.findByRole( 'button', { name: 'Pricing card' } ) ).toBeInTheDocument();

		// Act.
		fireEvent.click( screen.getByRole( 'button', { name: 'Close' } ) );

		// Assert.
		await waitFor( () => expect( screen.queryByRole( 'dialog' ) ).not.toBeInTheDocument() );
	} );
} );
