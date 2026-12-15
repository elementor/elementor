import * as React from 'react';
import { renderWithTheme } from 'test-utils';
import { fireEvent, screen } from '@testing-library/react';

import SidebarHelp from '../sidebar-help';

const mockHasLoadedEditorAngie = jest.fn( () => false );
const mockIsAngieAvailable = jest.fn( () => false );

jest.mock( '@elementor/editor-mcp', () => ( {
	...jest.requireActual( '@elementor/editor-mcp' ),
	hasLoadedEditorAngie: () => mockHasLoadedEditorAngie(),
	isAngieAvailable: () => mockIsAngieAvailable(),
	sendPromptToAngie: jest.fn(),
} ) );

type GuidedToursWindow = Window & { elementorGuidedToursConfig?: unknown };

describe( 'SidebarHelp', () => {
	afterEach( () => {
		delete ( window as GuidedToursWindow ).elementorGuidedToursConfig;
		mockHasLoadedEditorAngie.mockReturnValue( false );
		mockIsAngieAvailable.mockReturnValue( false );
	} );

	it.each( [
		{ scenario: 'the standalone Angie plugin is available', sdkLoaded: false, label: 'Ask Angie' },
		{ scenario: 'the Angie SDK is loaded in the editor', sdkLoaded: true, label: 'Ask AI' },
	] )( 'labels the AI menu item "$label" when $scenario', ( { sdkLoaded, label } ) => {
		// Arrange.
		mockHasLoadedEditorAngie.mockReturnValue( sdkLoaded );
		mockIsAngieAvailable.mockReturnValue( true );
		renderWithTheme( <SidebarHelp /> );

		// Act.
		fireEvent.click( screen.getByRole( 'button', { name: 'Help' } ) );

		// Assert.
		expect( screen.getByRole( 'menuitem', { name: label } ) ).toBeInTheDocument();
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
