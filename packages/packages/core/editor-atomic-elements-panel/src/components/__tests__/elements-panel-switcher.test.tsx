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

	afterEach( () => {
		jest.restoreAllMocks();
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

	it( 'should hand the focus over to the switcher that replaces the one that was used', () => {
		// Arrange.
		const { unmount } = render(
			<ElementsPanelSwitcher value={ ELEMENTS_PANEL_SELECTION.ATOMIC } isBlocked={ false } open={ open } />
		);

		const legacyButton = screen.getByLabelText( 'Legacy elements panel' );
		legacyButton.focus();

		// Act.
		fireEvent.click( legacyButton );
		unmount();

		render(
			<ElementsPanelSwitcher value={ ELEMENTS_PANEL_SELECTION.NON_ATOMIC } isBlocked={ false } open={ open } />
		);

		// Assert.
		expect( screen.getByLabelText( 'Legacy elements panel' ) ).toHaveFocus();
	} );

	it( 'should not hand the focus over when the new switcher mounts after the handoff expired', () => {
		// Arrange.
		const now = jest.spyOn( Date, 'now' );
		now.mockReturnValue( 1000 );

		const { unmount } = render(
			<ElementsPanelSwitcher value={ ELEMENTS_PANEL_SELECTION.ATOMIC } isBlocked={ false } open={ open } />
		);

		const legacyButton = screen.getByLabelText( 'Legacy elements panel' );
		legacyButton.focus();
		fireEvent.click( legacyButton );
		unmount();

		// Act.
		now.mockReturnValue( 5000 );

		render(
			<ElementsPanelSwitcher value={ ELEMENTS_PANEL_SELECTION.NON_ATOMIC } isBlocked={ false } open={ open } />
		);

		// Assert.
		expect( screen.getByLabelText( 'Legacy elements panel' ) ).not.toHaveFocus();
	} );

	it( 'should not hand the focus over when the switch was not made with the switcher focused', () => {
		// Arrange.
		const { unmount } = render(
			<ElementsPanelSwitcher value={ ELEMENTS_PANEL_SELECTION.ATOMIC } isBlocked={ false } open={ open } />
		);

		// Act. `fireEvent.click` doesn't focus the button, so the focus is not on the switcher.
		fireEvent.click( screen.getByLabelText( 'Legacy elements panel' ) );
		unmount();

		render(
			<ElementsPanelSwitcher value={ ELEMENTS_PANEL_SELECTION.NON_ATOMIC } isBlocked={ false } open={ open } />
		);

		// Assert.
		expect( screen.getByLabelText( 'Legacy elements panel' ) ).not.toHaveFocus();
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

	it( 'should disable both options while dragging', () => {
		// Arrange & Act.
		mockIsDragging.mockReturnValue( true );
		render( <ElementsPanelSwitcher value={ ELEMENTS_PANEL_SELECTION.ATOMIC } isBlocked={ false } open={ open } /> );

		// Assert.
		expect( screen.getByRole( 'button', { name: 'Atomic elements panel' } ) ).toBeDisabled();
		expect( screen.getByRole( 'button', { name: 'Legacy elements panel' } ) ).toBeDisabled();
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

	it.each( [
		[ ELEMENTS_PANEL_SELECTION.ATOMIC, 'Atomic elements panel' ],
		[ ELEMENTS_PANEL_SELECTION.NON_ATOMIC, 'Legacy elements panel' ],
	] )( 'should render icon-only options when %s is selected', ( value, selectedName ) => {
		// Arrange & Act.
		render( <ElementsPanelSwitcher value={ value } isBlocked={ false } open={ open } /> );

		// Assert.
		expect( screen.queryByText( 'Atomic' ) ).not.toBeInTheDocument();
		expect( screen.queryByText( 'Legacy' ) ).not.toBeInTheDocument();
		expect( screen.getByRole( 'group', { name: 'Elements panel' } ) ).toBeInTheDocument();
		expect( screen.getByRole( 'button', { name: selectedName } ) ).toHaveAttribute( 'aria-pressed', 'true' );
	} );

	it( 'should render the legacy option with the widgets grid icon that inherits the text color', () => {
		// Arrange & Act.
		render( <ElementsPanelSwitcher value={ ELEMENTS_PANEL_SELECTION.ATOMIC } isBlocked={ false } open={ open } /> );

		// Assert.
		/* eslint-disable testing-library/no-node-access */
		const icon = screen.getByRole( 'button', { name: 'Legacy elements panel' } ).querySelector( 'svg' );
		expect( icon ).toBeInTheDocument();
		expect( icon ).toHaveAttribute( 'viewBox', '0 0 24 24' );
		expect( icon?.querySelector( 'path' ) ).not.toHaveAttribute( 'fill' );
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
		expect( screen.getByRole( 'button', { name: 'Legacy elements panel' } ) ).toHaveAttribute(
			'data-guided-tour',
			'legacy-elements-switch'
		);
	} );
} );
