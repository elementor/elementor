import * as React from 'react';
import {
	ELEMENTS_PANEL_SELECTION,
	getElementsPanelSelection,
	setElementsPanelSelection,
} from '@elementor/editor-elements-panel';
import { __privateOpenRoute as openRoute } from '@elementor/editor-v1-adapters';
import { fireEvent, render, screen } from '@testing-library/react';

import { LEGACY_ELEMENTS_ROUTE } from '../../consts';
import { ElementsPanelSwitcher } from '../elements-panel-switcher';

const mockIsDragging = jest.fn();

jest.mock( '../../hooks/use-is-dragging', () => ( { useIsDragging: () => mockIsDragging() } ) );
jest.mock( '@elementor/editor-v1-adapters', () => ( {
	...jest.requireActual( '@elementor/editor-v1-adapters' ),
	__privateOpenRoute: jest.fn(),
} ) );

describe( 'ElementsPanelSwitcher', () => {
	const open = jest.fn();

	beforeEach( () => {
		open.mockClear();
		jest.mocked( openRoute ).mockClear();
		mockIsDragging.mockReturnValue( false );
		setElementsPanelSelection( ELEMENTS_PANEL_SELECTION.ATOMIC );
	} );

	it( 'should save legacy and open the legacy elements route when switching to legacy', () => {
		// Arrange.
		render( <ElementsPanelSwitcher value={ ELEMENTS_PANEL_SELECTION.ATOMIC } isBlocked={ false } open={ open } /> );

		// Act.
		fireEvent.click( screen.getByLabelText( 'Legacy elements panel' ) );

		// Assert.
		expect( getElementsPanelSelection() ).toBe( ELEMENTS_PANEL_SELECTION.NON_ATOMIC );
		expect( openRoute ).toHaveBeenCalledWith( LEGACY_ELEMENTS_ROUTE );
	} );

	it( 'should save atomic and open the atomic panel when switching to atomic', () => {
		// Arrange.
		setElementsPanelSelection( ELEMENTS_PANEL_SELECTION.NON_ATOMIC );
		render(
			<ElementsPanelSwitcher value={ ELEMENTS_PANEL_SELECTION.NON_ATOMIC } isBlocked={ false } open={ open } />
		);

		// Act.
		fireEvent.click( screen.getByLabelText( 'Atomic elements panel' ) );

		// Assert.
		expect( getElementsPanelSelection() ).toBe( ELEMENTS_PANEL_SELECTION.ATOMIC );
		expect( open ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'should not switch while dragging', () => {
		// Arrange.
		mockIsDragging.mockReturnValue( true );
		render( <ElementsPanelSwitcher value={ ELEMENTS_PANEL_SELECTION.ATOMIC } isBlocked={ false } open={ open } /> );

		// Act.
		fireEvent.click( screen.getByLabelText( 'Legacy elements panel' ) );

		// Assert.
		expect( getElementsPanelSelection() ).toBe( ELEMENTS_PANEL_SELECTION.ATOMIC );
		expect( openRoute ).not.toHaveBeenCalled();
	} );

	it( 'should not switch when the panel is blocked', () => {
		// Arrange.
		render( <ElementsPanelSwitcher value={ ELEMENTS_PANEL_SELECTION.ATOMIC } isBlocked={ true } open={ open } /> );

		// Act.
		fireEvent.click( screen.getByLabelText( 'Legacy elements panel' ) );

		// Assert.
		expect( getElementsPanelSelection() ).toBe( ELEMENTS_PANEL_SELECTION.ATOMIC );
		expect( openRoute ).not.toHaveBeenCalled();
	} );
} );
