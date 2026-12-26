import * as React from 'react';
import { renderWithTheme } from 'test-utils';
import { fireEvent, screen, waitFor } from '@testing-library/react';

import SidebarHelp from '../sidebar-help';

jest.mock( '@elementor/editor-mcp', () => ( {
	...jest.requireActual( '@elementor/editor-mcp' ),
	hasLoadedEditorAngie: () => false,
	isAngieAvailable: () => false,
	sendPromptToAngie: jest.fn(),
} ) );

type GuidedToursWindow = Window & {
	elementorGuidedToursConfig?: unknown;
	elementorGuidedTours?: unknown;
};

const setRuntime = ( runtime: unknown ) => {
	Object.assign( window, { elementorGuidedTours: runtime } );
};

const openToursMenu = () => {
	fireEvent.click( screen.getByRole( 'button', { name: 'Help' } ) );
	fireEvent.click( screen.getByRole( 'menuitem', { name: 'Tours' } ) );
};

describe( 'SidebarHelp', () => {
	afterEach( () => {
		delete ( window as GuidedToursWindow ).elementorGuidedToursConfig;
		delete ( window as GuidedToursWindow ).elementorGuidedTours;
	} );

	it( 'should list the menu tour under Tours and start it on click', () => {
		// Arrange.
		( window as GuidedToursWindow ).elementorGuidedToursConfig = {
			menuTours: [ { id: 'editor-experience', label: 'Take a tour', tour: {} } ],
		};
		const listener = jest.fn();
		window.addEventListener( 'elementor/guided-tours/start', listener );
		renderWithTheme( <SidebarHelp /> );

		// Act.
		fireEvent.click( screen.getByRole( 'button', { name: 'Help' } ) );
		const items = screen.getAllByRole( 'menuitem' );
		fireEvent.click( screen.getByRole( 'menuitem', { name: 'Tours' } ) );
		fireEvent.click( screen.getByRole( 'menuitem', { name: 'Take a tour' } ) );
		window.removeEventListener( 'elementor/guided-tours/start', listener );

		// Assert.
		expect( items[ 0 ] ).toHaveTextContent( 'Tours' );
		expect( items[ 1 ] ).toHaveTextContent( 'Help Center' );
		expect( listener ).toHaveBeenCalledTimes( 1 );
		expect( ( listener.mock.calls[ 0 ][ 0 ] as CustomEvent ).detail ).toEqual( { tourId: 'editor-experience' } );
	} );

	it( 'should not render Tours when there are no tours and Angie is off', () => {
		// Arrange.
		renderWithTheme( <SidebarHelp /> );

		// Act.
		fireEvent.click( screen.getByRole( 'button', { name: 'Help' } ) );

		// Assert.
		expect( screen.queryByRole( 'menuitem', { name: 'Tours' } ) ).not.toBeInTheDocument();
		expect( screen.getByRole( 'menuitem', { name: 'Help Center' } ) ).toBeInTheDocument();
	} );

	it( 'should ask before deleting a saved tour and keep it on cancel', async () => {
		// Arrange.
		const deleteSavedTour = jest.fn( () => Promise.resolve( true ) );
		setRuntime( {
			getSavedTours: () => [ { id: 'generated-1', title: 'Collection loop' } ],
			deleteSavedTour,
		} );
		renderWithTheme( <SidebarHelp /> );
		openToursMenu();

		// Act.
		fireEvent.click( screen.getByRole( 'button', { name: 'Delete tour' } ) );

		// Assert.
		expect( screen.getByText( 'Delete this tour?' ) ).toBeInTheDocument();
		expect( deleteSavedTour ).not.toHaveBeenCalled();

		// Act.
		fireEvent.click( screen.getByRole( 'button', { name: 'Cancel' } ) );

		// Assert.
		expect( deleteSavedTour ).not.toHaveBeenCalled();
		await waitFor( () => {
			expect( screen.queryByText( 'Delete this tour?' ) ).not.toBeInTheDocument();
		} );
	} );

	it( 'should list saved tours with a delete button and follow runtime updates', async () => {
		// Arrange.
		let saved = [ { id: 'generated-1', title: 'Collection loop' } ];
		const deleteSavedTour = jest.fn( ( tourId: string ) => {
			saved = saved.filter( ( tour ) => tour.id !== tourId );
			window.dispatchEvent( new CustomEvent( 'elementor/guided-tours/saved-tours-changed' ) );

			return Promise.resolve( true );
		} );
		setRuntime( {
			getSavedTours: () => saved,
			deleteSavedTour,
		} );
		renderWithTheme( <SidebarHelp /> );

		// Act.
		openToursMenu();

		// Assert.
		const savedItem = screen.getByRole( 'menuitem', { name: /Collection loop/ } );
		expect( savedItem ).toBeInTheDocument();

		// Act.
		fireEvent.click( screen.getByRole( 'button', { name: 'Delete tour' } ) );
		fireEvent.click( screen.getByRole( 'button', { name: 'Delete' } ) );

		// Assert.
		expect( deleteSavedTour ).toHaveBeenCalledWith( 'generated-1' );
		await waitFor( () => {
			expect( screen.queryByRole( 'menuitem', { name: /Collection loop/ } ) ).not.toBeInTheDocument();
		} );
	} );

	it( 'should start a saved tour through the start event', () => {
		// Arrange.
		setRuntime( {
			getSavedTours: () => [ { id: 'generated-2', title: 'Global classes' } ],
			deleteSavedTour: jest.fn(),
		} );
		const listener = jest.fn();
		window.addEventListener( 'elementor/guided-tours/start', listener );
		renderWithTheme( <SidebarHelp /> );

		// Act.
		openToursMenu();
		fireEvent.click( screen.getByRole( 'menuitem', { name: /Global classes/ } ) );
		window.removeEventListener( 'elementor/guided-tours/start', listener );

		// Assert.
		expect( ( listener.mock.calls[ 0 ][ 0 ] as CustomEvent ).detail ).toEqual( { tourId: 'generated-2' } );
	} );
} );
