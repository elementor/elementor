import * as React from 'react';
import { createMockPropType } from 'test-utils';
import { createEvent, fireEvent, render, screen, waitFor } from '@testing-library/react';

import { isCoreAtLeast } from '../../../../utils/is-core-at-least';
import { SizeField } from '../size-field';

jest.mock( '../../../../utils/is-core-at-least', () => ( {
	isCoreAtLeast: jest.fn(),
} ) );

const createDefaultPropType = ( settings = {} ) =>
	createMockPropType( {
		kind: 'union',
		prop_types: {
			size: createMockPropType( { key: 'size', kind: 'plain', settings } ),
		},
	} );

const renderSizeField = (
	value: string,
	onChange = jest.fn(),
	propType = createDefaultPropType(),
	additionalProps = {}
) => {
	return {
		onChange,
		...render( <SizeField value={ value } onChange={ onChange } propType={ propType } { ...additionalProps } /> ),
	};
};

describe( 'SizeField', () => {
	beforeEach( () => {
		jest.mocked( isCoreAtLeast ).mockReturnValue( true );

		jest.clearAllMocks();
	} );

	describe( 'Render Size', () => {
		it( 'should render the compatible size & unit values', () => {
			const propType = createDefaultPropType();

			renderSizeField( '10rem', jest.fn(), propType );

			const inputField = screen.getByRole( 'spinbutton' );
			expect( inputField ).toBeInTheDocument();
			expect( inputField ).toHaveValue( 10 );

			const unitSelector = screen.getByRole( 'button' );
			expect( unitSelector ).toBeInTheDocument();
			expect( unitSelector ).toHaveTextContent( 'rem' );
		} );

		it( 'should render the default unit, when the size value is not compatible', () => {
			const propType = createDefaultPropType( { available_units: [ 'px', '%' ] } );

			renderSizeField( 'auto', jest.fn(), propType );

			const inputField = screen.getByRole( 'spinbutton' );
			expect( inputField ).toBeInTheDocument();
			expect( inputField ).not.toHaveValue();

			const unitSelector = screen.getByRole( 'button' );
			expect( unitSelector ).toBeInTheDocument();
			expect( unitSelector ).toHaveTextContent( 'px' );
		} );

		it( 'should render with decimal value', () => {
			renderSizeField( '1.5%' );

			const inputField = screen.getByRole( 'spinbutton' );
			expect( inputField ).toHaveValue( 1.5 );

			const unitSelector = screen.getByRole( 'button' );
			expect( unitSelector ).toHaveTextContent( '%' );
		} );

		it( 'should render with default unit when value is empty string', () => {
			renderSizeField( '' );

			const inputField = screen.getByRole( 'spinbutton' );
			expect( inputField ).not.toHaveValue();

			const unitSelector = screen.getByRole( 'button' );
			expect( unitSelector ).toHaveTextContent( 'px' );
		} );

		it( 'should render default unit, when the size value is not compatible with default units', () => {
			renderSizeField( '49deg' );

			const inputField = screen.getByRole( 'spinbutton' );
			expect( inputField ).not.toHaveValue();

			const unitSelector = screen.getByRole( 'button' );
			expect( unitSelector ).toHaveTextContent( 'px' );
		} );

		it( 'should handle values with no unit specified', () => {
			renderSizeField( '100' );

			const inputField = screen.getByRole( 'spinbutton' );
			expect( inputField ).not.toHaveValue();

			const unitSelector = screen.getByRole( 'button' );
			expect( unitSelector ).toHaveTextContent( 'px' );
		} );

		it( 'should handle negative values in string', () => {
			renderSizeField( '-10px' );

			const inputField = screen.getByRole( 'spinbutton' );
			expect( inputField ).toHaveValue( -10 );
		} );
	} );

	describe( 'onChange', () => {
		it( 'should call onChange when input value changes', async () => {
			const onChange = jest.fn();
			renderSizeField( '10px', onChange );

			const inputField = screen.getByRole( 'spinbutton' );
			fireEvent.change( inputField, { target: { value: '20' } } );

			await waitFor( () => {
				expect( onChange ).toHaveBeenCalledWith( '20px' );
			} );
		} );

		it( 'should call onChange when unit changes', async () => {
			const onChange = jest.fn();
			renderSizeField( '10px', onChange );

			const unitSelector = screen.getByRole( 'button' );
			fireEvent.click( unitSelector );

			await waitFor( () => {
				expect( screen.getByRole( 'menu' ) ).toBeInTheDocument();
			} );

			const remMenuItem = screen
				.getAllByRole( 'menuitem' )
				.find( ( item ) => item.textContent?.toLowerCase() === 'rem' ) as HTMLElement;

			expect( remMenuItem ).toBeDefined();
			fireEvent.click( remMenuItem );

			await waitFor( () => {
				expect( onChange ).toHaveBeenCalledWith( '10rem' );
			} );
		} );

		it( 'should call onChange when custom size value changes', async () => {
			const onChange = jest.fn();

			renderSizeField( 'calc(100% - 20px)', onChange, createDefaultPropType(), {
				propTypeKey: 'global-custom-size-variable',
			} );

			await waitFor( () => {
				expect( screen.getByText( 'CSS function' ) ).toBeInTheDocument();
			} );

			const popoverInput = screen
				.getAllByRole( 'textbox' )
				.find( ( input ) => ( input as HTMLInputElement ).value === 'calc(100% - 20px)' ) as HTMLElement;

			expect( popoverInput ).toBeInTheDocument();
			fireEvent.change( popoverInput, { target: { value: 'clamp(1rem, 10px, 4rem)' } } );

			await waitFor( () => {
				expect( onChange ).toHaveBeenCalledWith( 'clamp(1rem, 10px, 4rem)' );
			} );
		} );

		it( 'should call onChange with "auto" when auto unit is selected and render text input', async () => {
			const onChange = jest.fn();
			const propType = createDefaultPropType( { available_units: [ 'px', 'auto' ] } );

			renderSizeField( '10px', onChange, propType );

			expect( screen.getByRole( 'spinbutton' ) ).toHaveValue( 10 );

			const unitSelector = screen.getByRole( 'button' );
			fireEvent.click( unitSelector );

			await waitFor( () => {
				expect( screen.getByRole( 'menu' ) ).toBeInTheDocument();
			} );

			const autoMenuItem = screen
				.getAllByRole( 'menuitem' )
				.find( ( item ) => item.textContent?.toLowerCase() === 'auto' ) as HTMLElement;

			expect( autoMenuItem ).toBeDefined();
			fireEvent.click( autoMenuItem );

			await waitFor( () => {
				expect( onChange ).toHaveBeenCalledWith( 'auto' );
			} );

			const sizeInput = screen.getByRole( 'textbox' );

			expect( sizeInput ).not.toHaveValue();
			expect( sizeInput ).toHaveAttribute( 'readonly' );
		} );
	} );

	describe( 'Prop Type', () => {
		it( 'should render size field without prop type', () => {
			render( <SizeField value="20rem" onChange={ jest.fn() } /> );

			const inputField = screen.getByRole( 'spinbutton' );
			expect( inputField ).toHaveValue( 20 );

			const unitSelector = screen.getByRole( 'button' );
			expect( unitSelector ).toHaveTextContent( 'rem' );
		} );

		it( 'should handle propType with empty available_units array', () => {
			const propType = createDefaultPropType( { available_units: [] } );

			renderSizeField( '10px', jest.fn(), propType );

			const inputField = screen.getByRole( 'spinbutton' );
			expect( inputField ).toBeInTheDocument();

			const unitSelector = screen.getByRole( 'button' );
			fireEvent.click( unitSelector );

			const menuItems = screen.getAllByRole( 'menuitem' );
			const units = [ 'px', '%', 'em', 'rem', 'ch', 'vw', 'vh', 's', 'ms', 'auto', 'custom' ];

			menuItems.forEach( ( option, index ) => {
				if ( units[ index ] === 'custom' ) {
					return;
				}

				expect( option ).toHaveTextContent( units[ index ].toUpperCase() );
			} );
		} );

		it( 'should render the Prop Type default unit and available units when value is empty', () => {
			const propType = createDefaultPropType( { default_unit: '%', available_units: [ 'px', '%', 'ch' ] } );

			renderSizeField( '', jest.fn(), propType );

			const inputField = screen.getByRole( 'spinbutton' );
			expect( inputField ).toBeInTheDocument();
			expect( inputField ).not.toHaveValue();

			const unitSelector = screen.getByRole( 'button' );
			expect( unitSelector ).toBeInTheDocument();
			expect( unitSelector ).toHaveTextContent( '%' );

			fireEvent.click( unitSelector );

			const menu = screen.getByRole( 'menu' );
			expect( menu ).toBeInTheDocument();

			const menuItems = screen.getAllByRole( 'menuitem' );
			const units = [ 'px', '%', 'ch' ];

			menuItems.forEach( ( option, index ) => {
				expect( option ).toHaveTextContent( units[ index ].toUpperCase() );
			} );
		} );
	} );

	describe( 'onPropTypeKeyChange', () => {
		it( 'should render custom size when propTypeKey is global-custom-size-variable', () => {
			renderSizeField( 'calc(100% - 20px)', jest.fn(), createDefaultPropType(), {
				propTypeKey: 'global-custom-size-variable',
			} );

			const inputField = screen.getByRole( 'textbox' );
			expect( inputField ).toBeInTheDocument();
			expect( inputField ).toHaveValue( 'calc(100% - 20px)' );

			const unitSelector = screen.getByRole( 'button' );
			expect( unitSelector ).toBeInTheDocument();
		} );

		it( 'should call onPropTypeKeyChange with global-custom-size-variable when switching to custom unit', async () => {
			const onPropTypeKeyChange = jest.fn();
			const propType = createDefaultPropType( { available_units: [ 'px', 'custom' ] } );

			renderSizeField( '10px', jest.fn(), propType, { onPropTypeKeyChange } );

			const unitSelector = screen.getByRole( 'button' );
			fireEvent.click( unitSelector );

			await waitFor( () => {
				expect( screen.getByRole( 'menu' ) ).toBeInTheDocument();
			} );

			const svgIcons = screen.getAllByText( '', { selector: 'svg' } );

			const customMenuItem = screen
				.getAllByRole( 'menuitem' )
				.find( ( item ) => svgIcons.some( ( svg ) => item.contains( svg ) ) ) as HTMLElement;

			expect( customMenuItem ).toBeDefined();
			fireEvent.click( customMenuItem );

			await waitFor( () => {
				expect( onPropTypeKeyChange ).toHaveBeenCalledWith( 'global-custom-size-variable' );
			} );
		} );

		it( 'should call onPropTypeKeyChange with global-size-variable when switching from custom to regular unit', async () => {
			const onPropTypeKeyChange = jest.fn();
			const propType = createDefaultPropType( { available_units: [ 'px', 'ch', 'custom' ] } );

			renderSizeField( 'calc(100% - 20px)', jest.fn(), propType, {
				propTypeKey: 'global-custom-size-variable',
				onPropTypeKeyChange,
			} );

			await waitFor( () => {
				expect( screen.getByText( 'CSS function' ) ).toBeInTheDocument();
			} );

			const backdrop = screen
				.getAllByText( '', { selector: 'div' } )
				.find( ( element ) => element.classList.contains( 'MuiBackdrop-root' ) ) as HTMLElement;

			fireEvent.click( backdrop );

			await waitFor( () => {
				expect( screen.queryByText( 'CSS function' ) ).not.toBeInTheDocument();
			} );

			const unitSelector = screen.getByRole( 'button' );
			fireEvent.click( unitSelector );

			await waitFor( () => {
				expect( screen.getByRole( 'menu' ) ).toBeInTheDocument();
			} );

			const chMenuItem = screen
				.getAllByRole( 'menuitem' )
				.find( ( item ) => item.textContent?.toLowerCase() === 'ch' ) as HTMLElement;

			expect( chMenuItem ).toBeDefined();
			fireEvent.click( chMenuItem );

			await waitFor( () => {
				expect( onPropTypeKeyChange ).toHaveBeenCalledWith( 'global-size-variable' );
			} );
		} );

		it( 'should not call onPropTypeKeyChange when switching between regular units', async () => {
			const onPropTypeKeyChange = jest.fn();
			const propType = createDefaultPropType( { available_units: [ 'px', 'vw', '%' ] } );

			renderSizeField( '10px', jest.fn(), propType, { onPropTypeKeyChange } );

			const unitSelector = screen.getByRole( 'button' );
			fireEvent.click( unitSelector );

			await waitFor( () => {
				expect( screen.getByRole( 'menu' ) ).toBeInTheDocument();
			} );

			const vwMenuItem = screen
				.getAllByRole( 'menuitem' )
				.find( ( item ) => item.textContent?.toLowerCase() === 'vw' ) as HTMLElement;

			expect( vwMenuItem ).toBeDefined();
			fireEvent.click( vwMenuItem );

			await waitFor( () => {
				expect( onPropTypeKeyChange ).not.toHaveBeenCalled();
			} );
		} );
	} );

	describe( 'Custom Size', () => {
		it( 'should open custom size popover on rendering custom value', async () => {
			renderSizeField( 'calc(100% - 20px)', jest.fn(), createDefaultPropType(), {
				propTypeKey: 'global-custom-size-variable',
			} );

			await waitFor( () => {
				expect( screen.getByText( 'CSS function' ) ).toBeInTheDocument();
			} );

			const popoverInput = screen
				.getAllByRole( 'textbox' )
				.find(
					( input ) =>
						( input as HTMLInputElement ).value === 'calc(100% - 20px)' &&
						! input.hasAttribute( 'readonly' )
				);
			expect( popoverInput ).toBeInTheDocument();
		} );

		it( 'should open custom size popover on input click when in custom mode', async () => {
			renderSizeField( 'calc(100% - 20px)', jest.fn(), createDefaultPropType(), {
				propTypeKey: 'global-custom-size-variable',
			} );

			await waitFor( () => {
				expect( screen.getByText( 'CSS function' ) ).toBeInTheDocument();
			} );

			const backdrop = screen
				.getAllByText( '', { selector: 'div' } )
				.find( ( element ) => element.classList.contains( 'MuiBackdrop-root' ) ) as HTMLElement;

			fireEvent.click( backdrop );

			await waitFor( () => {
				expect( screen.queryByText( 'CSS function' ) ).not.toBeInTheDocument();
			} );

			const sizeInput = screen.getByRole( 'textbox' );
			fireEvent.click( sizeInput );

			await waitFor( () => {
				expect( screen.getByText( 'CSS function' ) ).toBeInTheDocument();
			} );
		} );
	} );

	describe( 'Keyboard input restrictions', () => {
		it( 'should prevent "e" key input', () => {
			renderSizeField( '10px' );

			const inputField = screen.getByRole( 'spinbutton' );

			const event = createEvent.keyPress( inputField, { key: 'e' } );

			fireEvent( inputField, event );

			expect( inputField ).not.toHaveValue( '10e' );
		} );
	} );
} );
