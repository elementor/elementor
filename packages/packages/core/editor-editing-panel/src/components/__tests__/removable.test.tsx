import * as React from 'react';
import { renderWithTheme } from 'test-utils';
import { type Control } from '@elementor/editor-elements';
import { fireEvent, screen, within } from '@testing-library/react';

import { hasNoneCell, RemovableButton, RemovableCell, RemovableRow } from '../removable';

const MOUSE_CLICK_DETAIL = 1;
const KEYBOARD_CLICK_DETAIL = 0;

const createControl = ( type: string, controlVariant?: string ): Control => ( {
	type: 'control',
	value: { bind: 'svg', label: 'Icon', type, props: controlVariant ? { controlVariant } : {} },
} );

describe( 'removable', () => {
	it.each( [
		{ isShown: true, label: 'Icon', name: 'Hide icon' },
		{ isShown: false, label: 'CTA', name: 'Show cta' },
	] )( 'names the button "$name", lowercasing the label', ( { isShown, label, name } ) => {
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
		expect( screen.getByRole( 'button', { name: 'Show icon' } ) ).toBeInTheDocument();
		expect( screen.queryByRole( 'group' ) ).not.toBeInTheDocument();
	} );

	it.each( [
		{ control: createControl( 'svg-media', 'compact' ), expected: true, name: 'a compact media control' },
		{ control: createControl( 'image', 'compact' ), expected: true, name: 'a compact image control' },
		{ control: createControl( 'video', 'compact' ), expected: true, name: 'a compact video control' },
		{ control: createControl( 'svg-media' ), expected: false, name: 'a media card' },
		{ control: createControl( 'text', 'compact' ), expected: false, name: 'a compact text control' },
	] )( 'puts the None cell in $name: $expected', ( { control, expected } ) => {
		expect( hasNoneCell( control ) ).toBe( expected );
	} );

	describe( 'cell', () => {
		it.each( [
			{ isShown: true, name: 'Hide icon', pressed: 'false' },
			{ isShown: false, name: 'Show icon', pressed: 'true' },
		] )( 'names the cell "$name" and presses it while the part is hidden', ( { isShown, name, pressed } ) => {
			// Act.
			renderWithTheme( <RemovableCell label="Icon" isShown={ isShown } onToggle={ jest.fn() } /> );

			// Assert.
			expect( screen.getByRole( 'button', { name } ) ).toHaveAttribute( 'aria-pressed', pressed );
		} );

		it( 'reports whether the click came from the keyboard', () => {
			// Arrange.
			const onToggle = jest.fn();
			renderWithTheme( <RemovableCell label="Icon" isShown onToggle={ onToggle } /> );

			// Act.
			fireEvent.click( screen.getByRole( 'button' ), { detail: KEYBOARD_CLICK_DETAIL } );

			// Assert.
			expect( onToggle ).toHaveBeenCalledWith( true );
		} );

		it( 'takes focus once when asked to', () => {
			// Arrange.
			const onFocusTaken = jest.fn();

			// Act.
			renderWithTheme(
				<RemovableCell
					label="Icon"
					isShown={ false }
					onToggle={ jest.fn() }
					shouldTakeFocus
					onFocusTaken={ onFocusTaken }
				/>
			);

			// Assert.
			expect( screen.getByRole( 'button' ) ).toHaveFocus();
			expect( onFocusTaken ).toHaveBeenCalledTimes( 1 );
		} );

		it( 'renders the hidden row of a compact media control as a one-cell bar with the pressed None cell', () => {
			// Act.
			renderWithTheme(
				<RemovableRow
					removable={ { label: 'Icon', isShown: false, onToggle: jest.fn() } }
					control={ createControl( 'svg-media', 'compact' ) }
				/>
			);

			// Assert.
			const bar = screen.getByRole( 'group', { name: 'Icon' } );

			expect( screen.getByText( 'Icon' ) ).toBeInTheDocument();
			expect( within( bar ).getAllByRole( 'button' ) ).toHaveLength( 1 );
			expect( within( bar ).getByRole( 'button', { name: 'Show icon' } ) ).toHaveAttribute(
				'aria-pressed',
				'true'
			);
		} );

		it( 'keeps the button in the hidden row of any other control', () => {
			// Act.
			renderWithTheme(
				<RemovableRow
					removable={ { label: 'Icon', isShown: false, onToggle: jest.fn() } }
					control={ createControl( 'svg-media' ) }
				/>
			);

			// Assert.
			expect( screen.queryByRole( 'group' ) ).not.toBeInTheDocument();
			expect( screen.getByRole( 'button', { name: 'Show icon' } ) ).not.toHaveAttribute( 'aria-pressed' );
		} );
	} );
} );
