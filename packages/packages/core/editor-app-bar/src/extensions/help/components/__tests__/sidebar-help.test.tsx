import * as React from 'react';
import { renderWithTheme } from 'test-utils';
import { fireEvent, screen } from '@testing-library/react';

import SidebarHelp from '../sidebar-help';

jest.mock( '@elementor/editor-mcp', () => ( {
	...jest.requireActual( '@elementor/editor-mcp' ),
	hasLoadedEditorAngie: () => false,
	isAngieAvailable: () => false,
	sendPromptToAngie: jest.fn(),
} ) );

type GuidedToursWindow = Window & { elementorGuidedToursConfig?: unknown };

describe( 'SidebarHelp', () => {
	afterEach( () => {
		delete ( window as GuidedToursWindow ).elementorGuidedToursConfig;
	} );

	it( 'should render Take a tour as the first menu item and start the tour on click', () => {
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
		fireEvent.click( screen.getByRole( 'menuitem', { name: 'Take a tour' } ) );
		window.removeEventListener( 'elementor/guided-tours/start', listener );

		// Assert.
		expect( items[ 0 ] ).toHaveTextContent( 'Take a tour' );
		expect( items[ 1 ] ).toHaveTextContent( 'Help Center' );
		expect( listener ).toHaveBeenCalledTimes( 1 );
		expect( ( listener.mock.calls[ 0 ][ 0 ] as CustomEvent ).detail ).toEqual( { tourId: 'editor-experience' } );
	} );

	it( 'should track opening a guided tour', () => {
		// Arrange.
		( window as GuidedToursWindow ).elementorGuidedToursConfig = {
			menuTours: [ { id: 'editor-experience', label: 'Take a tour', tour: {} } ],
		};
		const dispatchEvent = jest.fn();
		Object.assign( window, {
			elementorCommon: {
				eventsManager: {
					dispatchEvent,
					config: { names: { guidedTours: { opened: 'guided_tour_opened' } } },
				},
			},
		} );
		renderWithTheme( <SidebarHelp /> );
		fireEvent.click( screen.getByRole( 'button', { name: 'Help' } ) );

		// Act.
		fireEvent.click( screen.getByRole( 'menuitem', { name: 'Take a tour' } ) );

		// Assert.
		expect( dispatchEvent ).toHaveBeenCalledWith( 'guided_tour_opened', {
			tour_id: 'editor-experience',
			surface: 'editor',
			source: 'help_menu',
		} );
		Reflect.deleteProperty( window, 'elementorCommon' );
	} );

	it( 'should not render Take a tour when there are no menu tours', () => {
		// Arrange.
		renderWithTheme( <SidebarHelp /> );

		// Act.
		fireEvent.click( screen.getByRole( 'button', { name: 'Help' } ) );

		// Assert.
		expect( screen.queryByText( 'Take a tour' ) ).not.toBeInTheDocument();
		expect( screen.getByRole( 'menuitem', { name: 'Help Center' } ) ).toBeInTheDocument();
	} );
} );
