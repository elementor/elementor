import * as React from 'react';
import {
	ELEMENTS_PANEL_SELECTION,
	getElementsPanelSelection,
	setElementsPanelSelection,
} from '@elementor/editor-elements-panel';
import { fireEvent, render, screen } from '@testing-library/react';

import { ElementsPanelSwitcher } from '../elements-panel-switcher';

const mockIsDragging = jest.fn();

jest.mock( '../../hooks/use-is-dragging', () => ( { useIsDragging: () => mockIsDragging() } ) );

describe( 'ElementsPanelSwitcher', () => {
	const open = jest.fn();
	const close = jest.fn();

	beforeEach( () => {
		open.mockClear();
		close.mockClear();
		mockIsDragging.mockReturnValue( false );
		setElementsPanelSelection( ELEMENTS_PANEL_SELECTION.ATOMIC );
	} );

	it( 'should save legacy and close the atomic panel when switching to legacy', () => {
		// Arrange.
		render(
			<ElementsPanelSwitcher
				value={ ELEMENTS_PANEL_SELECTION.ATOMIC }
				isBlocked={ false }
				open={ open }
				close={ close }
			/>
		);

		// Act.
		fireEvent.click( screen.getByLabelText( 'Legacy elements panel' ) );

		// Assert.
		expect( getElementsPanelSelection() ).toBe( ELEMENTS_PANEL_SELECTION.NON_ATOMIC );
		expect( close ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'should save atomic and open the atomic panel when switching to atomic', () => {
		// Arrange.
		setElementsPanelSelection( ELEMENTS_PANEL_SELECTION.NON_ATOMIC );
		render(
			<ElementsPanelSwitcher
				value={ ELEMENTS_PANEL_SELECTION.NON_ATOMIC }
				isBlocked={ false }
				open={ open }
				close={ close }
			/>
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
		render(
			<ElementsPanelSwitcher
				value={ ELEMENTS_PANEL_SELECTION.ATOMIC }
				isBlocked={ false }
				open={ open }
				close={ close }
			/>
		);

		// Act.
		fireEvent.click( screen.getByLabelText( 'Legacy elements panel' ) );

		// Assert.
		expect( getElementsPanelSelection() ).toBe( ELEMENTS_PANEL_SELECTION.ATOMIC );
		expect( close ).not.toHaveBeenCalled();
	} );

	it( 'should not switch when the panel is blocked', () => {
		// Arrange.
		render(
			<ElementsPanelSwitcher
				value={ ELEMENTS_PANEL_SELECTION.ATOMIC }
				isBlocked={ true }
				open={ open }
				close={ close }
			/>
		);

		// Act.
		fireEvent.click( screen.getByLabelText( 'Legacy elements panel' ) );

		// Assert.
		expect( getElementsPanelSelection() ).toBe( ELEMENTS_PANEL_SELECTION.ATOMIC );
		expect( close ).not.toHaveBeenCalled();
	} );

	it( 'should expose stable guided tour anchors on the switch buttons', () => {
		// Arrange.
		render(
			<ElementsPanelSwitcher
				value={ ELEMENTS_PANEL_SELECTION.ATOMIC }
				isBlocked={ false }
				open={ open }
				close={ close }
			/>
		);

		// Assert.
		expect( screen.getByRole( 'button', { name: 'Atomic elements panel' } ) ).toHaveAttribute(
			'data-guided-tour',
			'atomic-elements-switch'
		);
		expect( screen.getByRole( 'button', { name: 'Legacy elements panel' } ) ).toHaveAttribute(
			'data-guided-tour',
			'legacy-elements-switch'
		);
	} );
} );
