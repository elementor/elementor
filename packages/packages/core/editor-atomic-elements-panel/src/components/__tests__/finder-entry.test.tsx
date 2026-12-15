import * as React from 'react';
import {
	ELEMENTS_PANEL_SELECTION,
	setElementsPanelRestoreTab,
	setElementsPanelSelection,
} from '@elementor/editor-elements-panel';
import { __privateOpenRoute as openRoute } from '@elementor/editor-v1-adapters';
import { render } from '@testing-library/react';

import { LEGACY_ELEMENTS_ROUTE, SET_TAB_EVENT } from '../../consts';
import { usePanelActions, usePanelStatus } from '../../panel';
import { FinderEntry } from '../finder-entry';

jest.mock( '@elementor/editor-elements-panel', () => ( {
	ELEMENTS_PANEL_SELECTION: { ATOMIC: 'atomic', NON_ATOMIC: 'non_atomic' },
	setElementsPanelRestoreTab: jest.fn(),
	setElementsPanelSelection: jest.fn(),
} ) );
jest.mock( '@elementor/editor-v1-adapters', () => ( { __privateOpenRoute: jest.fn() } ) );
jest.mock( '../../panel', () => ( { usePanelActions: jest.fn(), usePanelStatus: jest.fn() } ) );

const FINDER_OPEN_PANEL_EVENT = 'elementor/finder/open-panel';

describe( 'FinderEntry', () => {
	const open = jest.fn();

	const requestPanel = ( panel: string ) =>
		window.dispatchEvent( new CustomEvent( FINDER_OPEN_PANEL_EVENT, { detail: { panel } } ) );

	const arrange = ( status: { isOpen: boolean; isBlocked: boolean } ) => {
		jest.mocked( usePanelStatus ).mockReturnValue( status );
		jest.mocked( usePanelActions ).mockReturnValue( { open, close: jest.fn() } );
		render( <FinderEntry /> );
	};

	beforeEach( () => {
		jest.clearAllMocks();
	} );

	it( 'should open the atomic panel on the my widgets tab when the panel is closed', () => {
		// Arrange.
		arrange( { isOpen: false, isBlocked: false } );

		// Act.
		requestPanel( 'my-widgets' );

		// Assert.
		expect( setElementsPanelRestoreTab ).toHaveBeenCalledWith( 'my-widgets' );
		expect( open ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'should switch to the my widgets tab without reopening when the panel is open', () => {
		// Arrange.
		arrange( { isOpen: true, isBlocked: false } );
		const onSetTab = jest.fn();
		window.addEventListener( SET_TAB_EVENT, onSetTab );

		// Act.
		requestPanel( 'my-widgets' );
		window.removeEventListener( SET_TAB_EVENT, onSetTab );

		// Assert.
		expect( onSetTab.mock.calls[ 0 ][ 0 ].detail ).toBe( 'my-widgets' );
		expect( setElementsPanelRestoreTab ).not.toHaveBeenCalled();
		expect( open ).not.toHaveBeenCalled();
	} );

	it( 'should switch to the classic panel route', () => {
		// Arrange.
		arrange( { isOpen: false, isBlocked: false } );

		// Act.
		requestPanel( 'classic' );

		// Assert.
		expect( setElementsPanelSelection ).toHaveBeenCalledWith( ELEMENTS_PANEL_SELECTION.NON_ATOMIC );
		expect( openRoute ).toHaveBeenCalledWith( LEGACY_ELEMENTS_ROUTE );
	} );

	it( 'should ignore every request while the panel is blocked', () => {
		// Arrange.
		arrange( { isOpen: false, isBlocked: true } );

		// Act.
		[ 'atomic', 'my-widgets', 'classic' ].forEach( requestPanel );

		// Assert.
		expect( open ).not.toHaveBeenCalled();
		expect( openRoute ).not.toHaveBeenCalled();
		expect( setElementsPanelRestoreTab ).not.toHaveBeenCalled();
	} );
} );
