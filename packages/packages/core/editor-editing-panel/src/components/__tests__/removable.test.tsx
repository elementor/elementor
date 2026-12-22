import * as React from 'react';
import { renderWithTheme } from 'test-utils';
import { fireEvent, screen } from '@testing-library/react';

import { RemovableButton, RemovableRow } from '../removable';

const MOUSE_CLICK_DETAIL = 1;
const KEYBOARD_CLICK_DETAIL = 0;

describe( 'removable', () => {
	it.each( [
		{ isShown: true, label: 'Icon', name: 'Hide Icon' },
		{ isShown: false, label: 'CTA', name: 'Show CTA' },
	] )( 'names the button "$name", keeping the label as written', ( { isShown, label, name } ) => {
		// Act.
		renderWithTheme( <RemovableButton label={ label } isShown={ isShown } onToggle={ jest.fn() } /> );

		// Assert.
		expect( screen.getByRole( 'button', { name } ) ).toBeInTheDocument();
	} );

	it.each( [
		{ detail: MOUSE_CLICK_DETAIL, isKeyboard: false },
		{ detail: KEYBOARD_CLICK_DETAIL, isKeyboard: true },
	] )( 'reports whether the click came from the keyboard: $isKeyboard', ( { detail, isKeyboard } ) => {
		// Arrange.
		const onToggle = jest.fn();
		renderWithTheme( <RemovableButton label="Icon" isShown onToggle={ onToggle } /> );

		// Act.
		fireEvent.click( screen.getByRole( 'button' ), { detail } );

		// Assert.
		expect( onToggle ).toHaveBeenCalledWith( isKeyboard );
	} );

	it( 'takes focus once when asked to', () => {
		// Arrange.
		const onFocusTaken = jest.fn();

		// Act.
		renderWithTheme(
			<RemovableButton
				label="Icon"
				isShown
				onToggle={ jest.fn() }
				shouldTakeFocus
				onFocusTaken={ onFocusTaken }
			/>
		);

		// Assert.
		expect( screen.getByRole( 'button' ) ).toHaveFocus();
		expect( onFocusTaken ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'renders a row with the label and the button', () => {
		// Act.
		renderWithTheme( <RemovableRow removable={ { label: 'Icon', isShown: false, onToggle: jest.fn() } } /> );

		// Assert.
		expect( screen.getByText( 'Icon' ) ).toBeInTheDocument();
		expect( screen.getByRole( 'button', { name: 'Show Icon' } ) ).toBeInTheDocument();
	} );
} );
