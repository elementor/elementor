import * as React from 'react';
import {
	ELEMENTS_PANEL_SELECTION,
	getElementsPanelSelection,
	setElementsPanelSelection,
} from '@elementor/editor-elements-panel';
import { __privateOpenRoute as openRoute } from '@elementor/editor-v1-adapters';
import { DirectionProvider, ThemeProvider } from '@elementor/ui';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { LEGACY_ELEMENTS_ROUTE } from '../../consts';
import { ElementsPanelSwitcher } from '../elements-panel-switcher';

jest.mock( '@elementor/editor-v1-adapters', () => ( {
	...jest.requireActual( '@elementor/editor-v1-adapters' ),
	__privateOpenRoute: jest.fn(),
} ) );

describe( 'ElementsPanelSwitcher', () => {
	const open = jest.fn();

	beforeEach( () => {
		open.mockClear();
		jest.mocked( openRoute ).mockClear();
		setElementsPanelSelection( ELEMENTS_PANEL_SELECTION.ATOMIC );
	} );

	afterEach( () => {
		jest.restoreAllMocks();
	} );

	it( 'should save legacy and open the legacy elements route when switching to legacy', () => {
		// Arrange.
		render( <ElementsPanelSwitcher value={ ELEMENTS_PANEL_SELECTION.ATOMIC } isBlocked={ false } open={ open } /> );

		// Act.
		fireEvent.click( screen.getByLabelText( 'Classic elements panel' ) );

		// Assert.
		expect( getElementsPanelSelection() ).toBe( ELEMENTS_PANEL_SELECTION.NON_ATOMIC );
		expect( openRoute ).toHaveBeenCalledWith( LEGACY_ELEMENTS_ROUTE );
	} );

	it( 'should hand the focus over to the switcher that replaces the one that was used', () => {
		// Arrange.
		const { unmount } = render(
			<ElementsPanelSwitcher value={ ELEMENTS_PANEL_SELECTION.ATOMIC } isBlocked={ false } open={ open } />
		);

		const legacyButton = screen.getByLabelText( 'Classic elements panel' );
		legacyButton.focus();

		// Act.
		fireEvent.click( legacyButton );
		unmount();

		render(
			<ElementsPanelSwitcher value={ ELEMENTS_PANEL_SELECTION.NON_ATOMIC } isBlocked={ false } open={ open } />
		);

		// Assert.
		expect( screen.getByLabelText( 'Classic elements panel' ) ).toHaveFocus();
	} );

	it( 'should not hand the focus over when the new switcher mounts after the handoff expired', () => {
		// Arrange.
		const now = jest.spyOn( Date, 'now' );
		now.mockReturnValue( 1000 );

		const { unmount } = render(
			<ElementsPanelSwitcher value={ ELEMENTS_PANEL_SELECTION.ATOMIC } isBlocked={ false } open={ open } />
		);

		const legacyButton = screen.getByLabelText( 'Classic elements panel' );
		legacyButton.focus();
		fireEvent.click( legacyButton );
		unmount();

		// Act.
		now.mockReturnValue( 5000 );

		render(
			<ElementsPanelSwitcher value={ ELEMENTS_PANEL_SELECTION.NON_ATOMIC } isBlocked={ false } open={ open } />
		);

		// Assert.
		expect( screen.getByLabelText( 'Classic elements panel' ) ).not.toHaveFocus();
	} );

	it( 'should not hand the focus over when the switch was not made with the switcher focused', () => {
		// Arrange.
		const { unmount } = render(
			<ElementsPanelSwitcher value={ ELEMENTS_PANEL_SELECTION.ATOMIC } isBlocked={ false } open={ open } />
		);

		// Act. `fireEvent.click` doesn't focus the button, so the focus is not on the switcher.
		fireEvent.click( screen.getByLabelText( 'Classic elements panel' ) );
		unmount();

		render(
			<ElementsPanelSwitcher value={ ELEMENTS_PANEL_SELECTION.NON_ATOMIC } isBlocked={ false } open={ open } />
		);

		// Assert.
		expect( screen.getByLabelText( 'Classic elements panel' ) ).not.toHaveFocus();
	} );

	it( 'should expose the attribute the legacy elements panel uses to avoid stealing the focus', () => {
		// Arrange & Act.
		render( <ElementsPanelSwitcher value={ ELEMENTS_PANEL_SELECTION.ATOMIC } isBlocked={ false } open={ open } /> );

		// Assert.
		expect( screen.getByRole( 'group', { name: 'Elements panel' } ) ).toHaveAttribute(
			'data-elements-panel-switcher'
		);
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

	it( 'should not switch when the panel is blocked', () => {
		// Arrange.
		render( <ElementsPanelSwitcher value={ ELEMENTS_PANEL_SELECTION.ATOMIC } isBlocked={ true } open={ open } /> );

		// Act.
		fireEvent.click( screen.getByLabelText( 'Classic elements panel' ) );

		// Assert.
		expect( getElementsPanelSelection() ).toBe( ELEMENTS_PANEL_SELECTION.ATOMIC );
		expect( openRoute ).not.toHaveBeenCalled();
	} );

	it.each( [
		[ ELEMENTS_PANEL_SELECTION.ATOMIC, 'Atomic elements panel' ],
		[ ELEMENTS_PANEL_SELECTION.NON_ATOMIC, 'Classic elements panel' ],
	] )( 'should render icon-only options when %s is selected', ( value, selectedName ) => {
		// Arrange & Act.
		render( <ElementsPanelSwitcher value={ value } isBlocked={ false } open={ open } /> );

		// Assert.
		expect( screen.queryByText( 'Atomic' ) ).not.toBeInTheDocument();
		expect( screen.queryByText( 'Legacy' ) ).not.toBeInTheDocument();
		expect( screen.getByRole( 'group', { name: 'Elements panel' } ) ).toBeInTheDocument();
		expect( screen.getByRole( 'button', { name: selectedName } ) ).toHaveAttribute( 'aria-pressed', 'true' );
	} );

	it.each( [
		[ 'Atomic elements panel', 'Atomic', 'MuiTooltip-tooltipPlacementLeft' ],
		[ 'Classic elements panel', 'Classic', 'MuiTooltip-tooltipPlacementRight' ],
	] )( 'should show a tooltip beside the %s option', async ( name, tooltip, placementClass ) => {
		// Arrange.
		render( <ElementsPanelSwitcher value={ ELEMENTS_PANEL_SELECTION.ATOMIC } isBlocked={ false } open={ open } /> );

		const button = screen.getByRole( 'button', { name } );

		// Act.
		fireEvent.mouseOver( button );

		// Assert.
		const tooltipElement = await screen.findByRole( 'tooltip' );
		expect( tooltipElement ).toHaveTextContent( tooltip );
		/* eslint-disable testing-library/no-node-access */
		expect( tooltipElement.firstElementChild ).toHaveClass( placementClass );
		/* eslint-enable testing-library/no-node-access */

		// Act.
		fireEvent.mouseLeave( button );

		// Assert.
		await waitFor( () => expect( screen.queryByRole( 'tooltip' ) ).not.toBeInTheDocument() );
	} );

	it.each( [
		[ 'Atomic elements panel', 'MuiTooltip-tooltipPlacementRight' ],
		[ 'Classic elements panel', 'MuiTooltip-tooltipPlacementLeft' ],
	] )( 'should mirror the tooltip side of the %s option in RTL', async ( name, placementClass ) => {
		// Arrange.
		render(
			<DirectionProvider rtl>
				<ThemeProvider>
					<ElementsPanelSwitcher
						value={ ELEMENTS_PANEL_SELECTION.ATOMIC }
						isBlocked={ false }
						open={ open }
					/>
				</ThemeProvider>
			</DirectionProvider>
		);

		// Act.
		fireEvent.mouseOver( screen.getByRole( 'button', { name } ) );

		// Assert.
		/* eslint-disable testing-library/no-node-access */
		expect( ( await screen.findByRole( 'tooltip' ) ).firstElementChild ).toHaveClass( placementClass );
		/* eslint-enable testing-library/no-node-access */
	} );

	it( 'should render the legacy option with the widgets fill eicon', () => {
		// Arrange & Act.
		render( <ElementsPanelSwitcher value={ ELEMENTS_PANEL_SELECTION.ATOMIC } isBlocked={ false } open={ open } /> );

		// Assert.
		/* eslint-disable testing-library/no-node-access */
		const icon = screen.getByRole( 'button', { name: 'Classic elements panel' } ).querySelector( 'i' );
		expect( icon ).toHaveClass( 'eicon-widgets-fill' );
		/* eslint-enable testing-library/no-node-access */
	} );

	it( 'should expose stable guided tour anchors on the switch buttons', () => {
		// Arrange & Act.
		render( <ElementsPanelSwitcher value={ ELEMENTS_PANEL_SELECTION.ATOMIC } isBlocked={ false } open={ open } /> );

		// Assert.
		expect( screen.getByRole( 'button', { name: 'Atomic elements panel' } ) ).toHaveAttribute(
			'data-guided-tour',
			'atomic-elements-switch'
		);
		expect( screen.getByRole( 'button', { name: 'Classic elements panel' } ) ).toHaveAttribute(
			'data-guided-tour',
			'legacy-elements-switch'
		);
	} );
} );
