import * as React from 'react';
import type { RefObject } from 'react';
import { createMockPropType, renderControl } from 'test-utils';
import type { SizePropValue } from '@elementor/editor-props';
import { fireEvent, screen, waitFor } from '@testing-library/react';

import { getAngleUnits, getLengthUnits, getTimeUnits } from '../sync/get-units';
import { UnstableSizeControl } from '../unstable-size-control';
import { isExtendedUnit } from '../utils/is-extended-unit';

jest.mock( '../utils/is-extended-unit' );
jest.mock( '../sync/get-units' );

const mockIsExtendedUnit = jest.mocked( isExtendedUnit );
const mockGetAngleUnits = jest.mocked( getAngleUnits );
const mockGetLengthUnits = jest.mocked( getLengthUnits );
const mockGetTimeUnits = jest.mocked( getTimeUnits );

const mockSizeProp = ( value?: SizePropValue[ 'value' ] ) => ( {
	$$type: 'size',
	value: { unit: 'px', size: null, ...value },
} );

const mockLengthUnits = () => [ 'px', 'rem', '%', 'em' ];

const createSizePropType = ( options: object = {} ) => {
	return createMockPropType( {
		kind: 'union',
		prop_types: {
			size: createMockPropType( {
				key: 'size',
				kind: 'plain',
				...options,
			} ),
			string: createMockPropType( { kind: 'plain' } ),
		},
	} );
};

describe( 'SizeControl', () => {
	beforeEach( () => {
		jest.clearAllMocks();
		mockIsExtendedUnit.mockReturnValue( false );
	} );

	it( 'should render the size control with its props', () => {
		// Arrange.
		const setValue = jest.fn();
		const units = mockLengthUnits();

		const props = {
			setValue,
			value: mockSizeProp(),
			bind: 'size',
			propType: createSizePropType( {
				settings: {
					available_units: units,
				},
			} ),
		};

		// Act.
		renderControl( <UnstableSizeControl placeholder="Enter size" />, props );

		// Assert.
		const sizeInput = screen.getByRole( 'spinbutton' );
		const unitSelectorButton = screen.getByRole( 'button' );

		expect( sizeInput ).toHaveAttribute( 'placeholder', 'Enter size' );

		fireEvent.click( unitSelectorButton );

		screen.getAllByRole( 'menuitem' ).forEach( ( option, index ) => {
			expect( option ).toHaveTextContent( units[ index ].toUpperCase() );
		} );
	} );

	it( 'should render null value correctly', () => {
		// Arrange.
		const setValue = jest.fn();
		const units = mockLengthUnits();

		const props = {
			setValue,
			value: null,
			bind: 'select',
			propType: createSizePropType( {
				settings: {
					available_units: units,
				},
			} ),
		};

		// Act.
		renderControl( <UnstableSizeControl />, props );

		// Assert.
		expect( screen.getByRole( 'spinbutton' ) ).toHaveDisplayValue( '' );
		expect( screen.getByRole( 'button', { name: 'px' } ) ).toBeInTheDocument();
	} );

	it( 'should render undefined size & undefined unit values', () => {
		// Arrange.
		const setValue = jest.fn();
		const units = mockLengthUnits();

		const props = {
			setValue,
			value: mockSizeProp( { size: undefined, unit: undefined } as unknown as SizePropValue[ 'value' ] ),
			bind: 'size',
			propType: createSizePropType( {
				settings: {
					available_units: units,
					default_unit: '%',
				},
			} ),
		};

		// Act.
		renderControl( <UnstableSizeControl />, props );

		// Assert.
		expect( screen.getByRole( 'spinbutton' ) ).toHaveDisplayValue( '' );
		expect( screen.getByRole( 'button', { name: '%' } ) ).toBeInTheDocument();
	} );

	it( 'should render null size & null unit values', () => {
		// Arrange.
		const setValue = jest.fn();
		const units = mockLengthUnits();

		const props = {
			setValue,
			value: mockSizeProp( { size: null, unit: null } as unknown as SizePropValue[ 'value' ] ),
			bind: 'size',
			propType: createSizePropType( {
				settings: {
					available_units: units,
					default_unit: 'rem',
				},
			} ),
		};

		// Act.
		renderControl( <UnstableSizeControl />, props );

		// Assert.
		expect( screen.getByRole( 'spinbutton' ) ).toHaveDisplayValue( '' );
		expect( screen.getByRole( 'button', { name: 'rem' } ) ).toBeInTheDocument();
	} );

	it( 'should pass the updated unit on change', () => {
		// Arrange.
		const setValue = jest.fn();
		const units = mockLengthUnits();

		const props = {
			setValue,
			value: mockSizeProp( { size: 10, unit: 'px' } ),
			bind: 'size',
			propType: createSizePropType( {
				settings: {
					available_units: units,
				},
			} ),
		};

		// Act.
		renderControl( <UnstableSizeControl />, props );

		const select = screen.getByRole( 'button' );

		fireEvent.click( select );

		const remOption = screen.getByText( 'REM' );

		fireEvent.click( remOption );

		// Assert.
		expect( setValue ).toHaveBeenCalledWith( { $$type: 'size', value: { size: 10, unit: 'rem' } } );
	} );

	it( 'should pass the updated size on change', () => {
		// Arrange.
		const setValue = jest.fn();
		const units = mockLengthUnits();

		const props = {
			setValue,
			value: mockSizeProp( { size: 10, unit: 'px' } ),
			bind: 'size',
			propType: createSizePropType( {
				settings: {
					available_units: units,
				},
			} ),
		};

		// Act.
		renderControl( <UnstableSizeControl />, props );

		const sizeInput = screen.getByRole( 'spinbutton' );

		// Assert.
		expect( sizeInput ).toHaveValue( 10 );

		// Act.
		fireEvent.input( sizeInput, { target: { value: '20' } } );

		// Assert.
		expect( setValue ).toHaveBeenCalledWith( { $$type: 'size', value: { size: 20, unit: 'px' } } );
	} );

	it( 'should pass empty size to setValue if the size is invalid', () => {
		// Arrange.
		const setValue = jest.fn();
		const units = mockLengthUnits();

		const props = {
			setValue,
			value: mockSizeProp( { size: 10, unit: 'px' } ),
			bind: 'size',
			propType: createSizePropType( {
				settings: {
					available_units: units,
				},
			} ),
		};

		// Act.
		renderControl( <UnstableSizeControl />, props );

		const sizeInput = screen.getByRole( 'spinbutton' );

		fireEvent.input( sizeInput, { target: { value: 'invalid' } } );

		// Assert.
		expect( setValue ).toHaveBeenCalledWith( {
			$$type: 'size',
			value: {
				size: '',
				unit: 'px',
			},
		} );
	} );

	it( 'should pass empty size to setValue when the size value is empty', () => {
		// Arrange.
		const setValue = jest.fn();
		const units = mockLengthUnits();

		const props = {
			setValue,
			value: mockSizeProp( { size: 10, unit: 'px' } ),
			bind: 'size',
			propType: createSizePropType( {
				settings: {
					available_units: units,
				},
			} ),
		};

		// Act.
		renderControl( <UnstableSizeControl />, props );

		const sizeInput = screen.getByRole( 'spinbutton' );

		fireEvent.input( sizeInput, { target: { value: '' } } );

		// Assert.
		expect( setValue ).toHaveBeenCalledWith( {
			$$type: 'size',
			value: {
				size: '',
				unit: 'px',
			},
		} );
	} );

	it( 'should switch to plain size', () => {
		// Arrange.
		mockIsExtendedUnit.mockReturnValue( true );

		const setValue = jest.fn();

		const props = {
			setValue,
			value: mockSizeProp( { size: 10, unit: 'px' } ),
			bind: 'size',
			propType: createSizePropType( {
				settings: {
					available_units: [ 'px', 'rem', 'auto' ],
				},
			} ),
		};

		// Act.
		renderControl( <UnstableSizeControl />, props );

		const select = screen.getByRole( 'button' );

		// Act.
		fireEvent.click( select );

		const option = screen.getByText( 'AUTO' );

		fireEvent.click( option );

		// Assert.
		expect( setValue ).toHaveBeenCalledWith( {
			$$type: 'size',
			value: {
				unit: 'auto',
				size: '',
			},
		} );
	} );

	it( 'should restore the prev valid value on blur when the size is empty and the field is required', () => {
		// Arrange.
		const setValue = jest.fn();

		const requiredPropType = createMockPropType( {
			key: 'size',
			kind: 'plain',
			settings: {
				required: true,
				available_units: [ 'px', 'rem', 'auto' ],
			},
		} );

		const props = {
			setValue,
			value: mockSizeProp( { size: 10, unit: 'px' } ),
			bind: 'select',
			propType: requiredPropType,
		};

		// Act.
		renderControl( <UnstableSizeControl />, props );

		const sizeInput = screen.getByRole( 'spinbutton' );

		fireEvent.input( sizeInput, { target: { value: '' } } );

		// Assert.
		expect( sizeInput ).toHaveDisplayValue( '' );

		fireEvent.blur( sizeInput );

		expect( sizeInput ).toHaveDisplayValue( '10' );
	} );

	it( 'should not call setValue when required and size is cleared (validation blocks empty value)', () => {
		// Arrange.
		const setValue = jest.fn();

		const requiredPropType = createMockPropType( {
			key: 'size',
			kind: 'plain',
			settings: {
				required: true,
				available_units: [ 'px', 'rem', 'vh' ],
			},
		} );

		const props = {
			setValue,
			value: mockSizeProp( { size: 10, unit: 'vh' } ),
			bind: 'select',
			propType: requiredPropType,
		};

		// Act.
		renderControl( <UnstableSizeControl />, props );

		const sizeInput = screen.getByRole( 'spinbutton' );
		fireEvent.input( sizeInput, { target: { value: '' } } );

		// Assert.
		expect( setValue ).not.toHaveBeenCalled();
		expect( sizeInput ).toHaveDisplayValue( '' );
	} );

	it( 'should not restore the previous value on blur when the size is empty and the field is not required', () => {
		// Arrange.
		const setValue = jest.fn();
		const bind = 'select';

		const notRequiredPropType = createMockPropType( {
			key: 'size',
			kind: 'plain',
			settings: {
				required: false,
				available_units: [ 'px' ],
			},
		} );

		const props = {
			setValue,
			value: mockSizeProp( { size: 10, unit: 'px' } ),
			bind,
			propType: notRequiredPropType,
		};

		// Act.
		const { rerender } = renderControl( <UnstableSizeControl />, props );

		const sizeInput = screen.getByRole( 'spinbutton' );

		// Assert.
		expect( sizeInput ).toHaveDisplayValue( '10' );

		fireEvent.input( sizeInput, { target: { value: '' } } );

		expect( setValue ).toHaveBeenCalledWith( {
			$$type: 'size',
			value: {
				size: '',
				unit: 'px',
			},
		} );

		rerender( <UnstableSizeControl />, {
			value: { [ bind ]: mockSizeProp( { size: '', unit: 'px' } ) },
		} );

		fireEvent.blur( sizeInput );

		// Assert.
		expect( sizeInput ).toHaveDisplayValue( '' );
		expect( setValue ).toHaveBeenLastCalledWith( null );
	} );

	it( 'should not call setValue(null) on blur when not required and unit is auto', () => {
		// Arrange.
		const setValue = jest.fn();

		const props = {
			setValue,
			value: mockSizeProp( { size: '', unit: 'auto' } ),
			bind: 'select',
			propType: createSizePropType( {
				settings: {
					required: false,
					available_units: [ 'px', 'auto' ],
				},
			} ),
		};

		// Act.
		renderControl( <UnstableSizeControl />, props );

		const sizeInput = screen.getByRole( 'spinbutton' );
		fireEvent.blur( sizeInput );

		// Assert.
		expect( setValue ).not.toHaveBeenCalledWith( null );
	} );

	it( 'should set bound value to null when switching from auto to px with', () => {
		mockIsExtendedUnit.mockImplementation( ( unit ) => unit === 'auto' || unit === 'custom' );

		const setValue = jest.fn();
		const bind = 'select';

		const props = {
			setValue,
			value: mockSizeProp( { size: '', unit: 'auto' } ),
			bind,
			propType: createSizePropType( {
				settings: {
					required: false,
					available_units: [ 'px', 'auto' ],
				},
			} ),
		};

		const { rerender } = renderControl( <UnstableSizeControl />, props );

		fireEvent.click( screen.getByRole( 'button', { name: 'auto' } ) );
		fireEvent.click( screen.getByText( 'PX' ) );

		expect( setValue ).toHaveBeenCalledWith( null );
		expect( setValue ).not.toHaveBeenCalledWith( {
			$$type: 'size',
			value: { size: '', unit: 'px' },
		} );

		rerender( <UnstableSizeControl />, {
			value: { [ bind ]: null },
		} );

		expect( screen.getByRole( 'button', { name: 'px' } ) ).toBeInTheDocument();
		expect( screen.getByRole( 'spinbutton' ) ).toHaveDisplayValue( '' );
	} );

	it( 'should not call setValue(null) on blur when not required and unit is custom', () => {
		// Arrange.
		mockIsExtendedUnit.mockReturnValue( true );

		const setValue = jest.fn();

		const props = {
			setValue,
			value: mockSizeProp( { size: 'my-custom', unit: 'custom' } ),
			bind: 'select',
			propType: createSizePropType( {
				settings: {
					required: false,
					available_units: [ 'px', 'custom' ],
				},
			} ),
		};

		const anchorEl = {
			current: document.body,
		} as unknown as RefObject< HTMLDivElement | null >;

		// Act.
		renderControl( <UnstableSizeControl anchorRef={ anchorEl } />, props );

		const customInput = screen.getByDisplayValue( 'my-custom' );
		fireEvent.blur( customInput );

		// Assert.
		expect( setValue ).not.toHaveBeenCalledWith( null );
	} );

	it( 'should render 0 as a valid size', () => {
		// Arrange.
		const setValue = jest.fn();

		const props = {
			setValue,
			value: mockSizeProp( { size: 10, unit: 'px' } ),
			bind: 'select',
			propType: createSizePropType( {
				settings: {
					available_units: [ 'px', 'rem', 'auto' ],
				},
			} ),
		};

		// Act.
		renderControl( <UnstableSizeControl />, props );

		const sizeInput = screen.getByRole( 'spinbutton' );

		// Assert.
		expect( sizeInput ).toHaveDisplayValue( '10' );

		// Act.
		fireEvent.input( sizeInput, { target: { value: '0' } } );

		// Assert.
		expect( sizeInput ).toHaveDisplayValue( '0' );
		expect( setValue ).toHaveBeenLastCalledWith( { $$type: 'size', value: { size: 0, unit: 'px' } } );
	} );

	it( 'should render custom value correctly', async () => {
		// Arrange.
		mockIsExtendedUnit.mockReturnValue( true );

		const setValue = jest.fn();
		const customOptionElement =
			'M11 2.25C11.7293 2.25 12.4286 2.53994 12.9443 3.05566C13.4601 3.57139 13.75 4.27065 13.75 5C13.75 5.41421 13.4142 5.75 13 5.75C12.5858 5.75 12.25 5.41421 12.25 5C12.25 4.66848 12.1182 4.35063 11.8838 4.11621C11.6788 3.9112 11.41 3.78436 11.124 3.75586L11 3.75C10.814 3.75 10.6506 3.81583 10.4551 4.11426C10.2346 4.45097 10.039 4.99859 9.85547 5.79395C9.67493 6.57636 9.5225 7.51803 9.34961 8.60254C9.21917 9.42077 9.07773 10.3124 8.90625 11.25H11C11.4142 11.25 11.75 11.5858 11.75 12C11.75 12.4142 11.4142 12.75 11 12.75H8.62109C8.43063 13.7634 8.27485 14.7306 8.13086 15.6338C7.96004 16.7053 7.79989 17.7015 7.60547 18.5439C7.41407 19.3732 7.17193 20.1385 6.79883 20.708C6.4006 21.3157 5.81393 21.75 5 21.75C4.27065 21.75 3.57139 21.4601 3.05566 20.9443C2.53994 20.4286 2.25 19.7293 2.25 19C2.25 18.5858 2.58579 18.25 3 18.25C3.41421 18.25 3.75 18.5858 3.75 19C3.75 19.3315 3.88179 19.6494 4.11621 19.8838C4.35063 20.1182 4.66848 20.25 5 20.25C5.18595 20.25 5.3494 20.1842 5.54492 19.8857C5.76544 19.549 5.96099 19.0014 6.14453 18.2061C6.32507 17.4236 6.4775 16.482 6.65039 15.3975C6.78083 14.5792 6.92227 13.6876 7.09375 12.75H5C4.58579 12.75 4.25 12.4142 4.25 12C4.25 11.5858 4.58579 11.25 5 11.25H7.37891C7.56937 10.2366 7.72515 9.26942 7.86914 8.36621C8.03996 7.29469 8.20011 6.29853 8.39453 5.45605C8.58593 4.62675 8.82807 3.86147 9.20117 3.29199C9.5994 2.6843 10.1861 2.25 11 2.25Z';

		const requiredPropType = createMockPropType( {
			key: 'size',
			kind: 'plain',
			settings: {
				required: true,
				available_units: [ 'custom' ],
			},
		} );

		const props = {
			setValue,
			value: mockSizeProp( { size: 'my-custom-size', unit: 'custom' } ),
			bind: 'select',
			propType: requiredPropType,
		};

		const anchorEl = {
			current: document.body,
		} as unknown as RefObject< HTMLDivElement | null >;

		// Act.
		renderControl( <UnstableSizeControl anchorRef={ anchorEl } />, props );

		const selectButton = screen.getByRole( 'button' );
		const customInput = screen.getByDisplayValue( 'my-custom-size' );

		// Assert.
		expect( customInput ).toHaveValue( 'my-custom-size' );
		expect( selectButton ).toContainHTML( customOptionElement );
	} );

	it( 'should open custom popover and update value and close popover on "enter" key is press', async () => {
		// Arrange.
		mockIsExtendedUnit.mockReturnValue( true );

		const setValue = jest.fn();

		const props = {
			setValue,
			value: mockSizeProp( { size: 'my-custom-size', unit: 'custom' } ),
			bind: 'select',
			propType: createMockPropType( {
				key: 'size',
				kind: 'plain',
				settings: {
					required: true,
					available_units: [ 'custom' ],
				},
			} ),
		};

		const anchorEl = {
			current: document.body,
		} as unknown as RefObject< HTMLDivElement | null >;

		// Act.
		renderControl( <UnstableSizeControl anchorRef={ anchorEl } />, props );

		expect( screen.queryByText( 'CSS function' ) ).not.toBeInTheDocument();

		// open custom popover by input click
		fireEvent.click( screen.getByDisplayValue( 'my-custom-size' ) );

		await waitFor( () => {
			expect( screen.getByText( 'CSS function' ) ).toBeInTheDocument();
		} );

		const [ , popoverInput ] = screen.getAllByRole( 'textbox', { hidden: true } );

		fireEvent.input( popoverInput, { target: { value: 'updated:my-custom-size' } } );

		expect( setValue ).toHaveBeenCalledWith( {
			$$type: 'size',
			value: {
				size: 'updated:my-custom-size',
				unit: 'custom',
			},
		} );

		setValue.mockClear();

		fireEvent.keyDown( popoverInput, { key: 'Enter' } );

		expect( setValue ).not.toHaveBeenCalled();
		expect( screen.queryByText( 'CSS function' ) ).not.toBeInTheDocument();
	} );

	describe( 'Units', () => {
		it( 'should use BE config units if units is not available in prop type settings', () => {
			// Arrange.
			mockGetLengthUnits.mockReturnValue( [ 'px', 'ch', '%' ] );

			const setValue = jest.fn();

			const props = {
				setValue,
				value: mockSizeProp(),
				bind: 'select',
				propType: createSizePropType(),
			};

			// Act.
			renderControl( <UnstableSizeControl />, props );

			const select = screen.getByRole( 'button' );

			fireEvent.click( select );

			const options = screen.getAllByRole( 'menuitem' );

			// Assert.
			expect( options ).toHaveLength( 3 );
			expect( options[ 0 ] ).toHaveTextContent( 'PX' );
			expect( options[ 1 ] ).toHaveTextContent( 'CH' );
			expect( options[ 2 ] ).toHaveTextContent( '%' );
		} );

		it( 'should use angle units if variant of angle provided ', () => {
			// Arrange.
			mockGetLengthUnits.mockReturnValue( [ 'px', 'ch', '%' ] );
			mockGetAngleUnits.mockReturnValue( [ 'deg', 'rad', 'grad', 'turn' ] );

			const setValue = jest.fn();

			const props = {
				setValue,
				value: mockSizeProp( { size: 10, unit: 'px' } ),
				bind: 'select',
				propType: createSizePropType(),
			};

			// Act.
			renderControl( <UnstableSizeControl variant="angle" />, props );

			const select = screen.getByRole( 'button' );

			// Act.
			fireEvent.click( select );

			const expected = [ 'deg', 'rad', 'grad', 'turn' ];

			screen.getAllByRole( 'menuitem' ).forEach( ( option, index ) => {
				expect( option ).toHaveTextContent( expected[ index ].toUpperCase() );
			} );
		} );

		it( 'should use time units if variant of time provided', () => {
			// Arrange.
			mockGetTimeUnits.mockReturnValue( [ 's', 'ms' ] );

			const setValue = jest.fn();

			const props = {
				setValue,
				value: mockSizeProp( { size: 1, unit: 's' } ),
				bind: 'select',
				propType: createSizePropType(),
			};

			// Act.
			renderControl( <UnstableSizeControl variant="time" />, props );

			const select = screen.getByRole( 'button' );
			fireEvent.click( select );

			const options = screen.getAllByRole( 'menuitem' );

			// Assert.
			const units = [ 's', 'ms' ];

			expect( options ).toHaveLength( units.length );

			options.forEach( ( option, index ) => {
				expect( option ).toHaveTextContent( units[ index ].toUpperCase() );
			} );
		} );
	} );

	describe( 'Keyboard Unit Selection', () => {
		it.each( [
			{ input: [ '%' ], expected: '%', description: 'exact match' },
			{ input: [ 'r' ], expected: 'rem', description: 'prefix match' },
			{ input: [ 'e' ], expected: 'em', description: 'prefix match' },
			{ input: [ 'p' ], expected: 'px', description: 'prefix match' },
			{ input: [ 'k' ], description: 'no match - should not change unit' },
		] )( 'should handle unit selection by keyboard - $description', ( { input, expected } ) => {
			// Arrange.
			const setValue = jest.fn();
			const units = mockLengthUnits();

			const props = {
				setValue,
				value: mockSizeProp( { size: 10, unit: 'px' } ),
				bind: 'select',
				propType: createSizePropType( {
					settings: {
						available_units: units,
					},
				} ),
			};

			// Act.
			renderControl( <UnstableSizeControl />, props );

			const sizeInput = screen.getByRole( 'spinbutton' );

			// Act.
			input.forEach( ( key ) => {
				fireEvent.keyDown( sizeInput, { key } );
			} );

			// Assert.
			if ( expected && expected !== 'px' ) {
				expect( setValue ).toHaveBeenCalledWith( { $$type: 'size', value: { size: 10, unit: expected } } );
			} else {
				expect( setValue ).not.toHaveBeenCalled();
			}
		} );

		it( 'should handle buffer in unit selection (max 3 chars)', () => {
			// Arrange.
			const setValue = jest.fn();
			const props = {
				setValue,
				value: mockSizeProp( { size: 10, unit: 'px' } ),
				bind: 'select',
				propType: createSizePropType( {
					settings: {
						available_units: [ 'px', 'rem', 'em' ],
					},
				} ),
			};

			// Act.
			renderControl( <UnstableSizeControl />, props );

			const sizeInput = screen.getByRole( 'spinbutton' );

			fireEvent.keyDown( sizeInput, { key: 'r' } );
			fireEvent.keyDown( sizeInput, { key: 'e' } );
			fireEvent.keyDown( sizeInput, { key: 'm' } );

			// Assert.
			expect( setValue ).toHaveBeenCalledWith( { $$type: 'size', value: { size: 10, unit: 'rem' } } );
		} );

		it( 'should match auto unit via keyboard shortcut', () => {
			// Arrange.
			const setValue = jest.fn();
			const props = {
				setValue,
				value: mockSizeProp( { size: 10, unit: 'px' } ),
				bind: 'select',
				propType: createSizePropType( {
					settings: {
						available_units: [ 'px', 'auto' ],
					},
				} ),
			};

			// Act.
			renderControl( <UnstableSizeControl />, props );

			const sizeInput = screen.getByRole( 'spinbutton' );

			setValue.mockClear();
			mockIsExtendedUnit.mockReturnValue( true );

			fireEvent.keyDown( sizeInput, { key: 'a' } );
			fireEvent.keyDown( sizeInput, { key: 'u' } );
			fireEvent.keyDown( sizeInput, { key: 't' } );
			fireEvent.keyDown( sizeInput, { key: 'o' } );

			// Assert.
			expect( setValue ).toHaveBeenCalledWith( { $$type: 'size', value: { size: '', unit: 'auto' } } );
		} );

		it( 'should handle buffer overflow in unit selection (max 3 chars) - custom', () => {
			// Arrange.
			const setValue = jest.fn();
			const props = {
				setValue,
				value: mockSizeProp( { size: 10, unit: 'px' } ),
				bind: 'select',
				propType: createSizePropType( {
					settings: {
						available_units: [ 'px', 'auto', 'custom' ],
					},
				} ),
			};
			renderControl( <UnstableSizeControl />, props );

			mockIsExtendedUnit.mockReturnValue( true );

			const sizeInput = screen.getByRole( 'spinbutton' );

			fireEvent.keyDown( sizeInput, { key: 'c' } );
			fireEvent.keyDown( sizeInput, { key: 'u' } );
			fireEvent.keyDown( sizeInput, { key: 's' } );
			fireEvent.keyDown( sizeInput, { key: 't' } );

			// Assert.
			expect( setValue ).toHaveBeenLastCalledWith( {
				$$type: 'size',
				value: {
					size: '',
					unit: 'custom',
				},
			} );
		} );

		it( 'should handle default unit when defaultUnit is provided', () => {
			// Arrange.
			const setValue = jest.fn();

			const props = {
				setValue,
				value: mockSizeProp(),
				bind: 'select',
				propType: createSizePropType( {
					settings: {
						available_units: [ 'px', 'auto', '%', 'rem' ],
						default_unit: 'rem',
					},
				} ),
			};

			// Act.
			renderControl( <UnstableSizeControl />, props );

			const sizeInput = screen.getByRole( 'spinbutton' );

			// Act
			fireEvent.input( sizeInput, { target: { value: '20' } } );

			// Assert
			expect( setValue ).toHaveBeenCalledWith( { $$type: 'size', value: { size: 20, unit: 'rem' } } );
		} );

		it( 'should ignore key-combinations (such as ctrl, alt/opt, meta/cmd)', () => {
			// Arrange.
			const setValue = jest.fn();
			const props = {
				setValue,
				value: mockSizeProp( { size: 10, unit: 'px' } ),
				bind: 'select',
				propType: createSizePropType( {
					settings: {
						available_units: [ 'px', 'rem', 'em', 'auto' ],
					},
				} ),
			};

			// Act.
			renderControl( <UnstableSizeControl />, props );

			const sizeInput = screen.getByRole( 'spinbutton' );

			fireEvent.keyDown( sizeInput, { key: 'a', ctrlKey: true } );

			// Assert.
			expect( setValue ).not.toHaveBeenCalled();
		} );

		describe( 'Angle Units Support', () => {
			it( 'should handle angle unit keyboard shortcuts "deg"', () => {
				// Arrange.
				const setValue = jest.fn();

				const props = {
					setValue,
					value: mockSizeProp( { size: 45, unit: 'turn' } ),
					bind: 'select',
					propType: createSizePropType( {
						settings: {
							available_units: [ 'deg', 'turn', 'grad', 'rad' ],
						},
					} ),
				};
				// Act.
				renderControl( <UnstableSizeControl />, props );

				const sizeInput = screen.getByRole( 'spinbutton' );

				fireEvent.keyDown( sizeInput, { key: 'd' } );

				// Assert.
				expect( setValue ).toHaveBeenCalledWith( { $$type: 'size', value: { size: 45, unit: 'deg' } } );
			} );

			it( 'should handle angle unit keyboard shortcuts "rad"', () => {
				// Arrange.
				const setValue = jest.fn();
				const props = {
					setValue,
					value: mockSizeProp( { size: 45, unit: 'deg' } ),
					bind: 'select',
					propType: createSizePropType( {
						settings: {
							available_units: [ 'deg', 'turn', 'grad', 'rad' ],
						},
					} ),
				};
				// Act.
				renderControl( <UnstableSizeControl />, props );

				const sizeInput = screen.getByRole( 'spinbutton' );

				fireEvent.keyDown( sizeInput, { key: 'r' } );

				// Assert.
				expect( setValue ).toHaveBeenCalledWith( { $$type: 'size', value: { size: 45, unit: 'rad' } } );
			} );

			it( 'should handle angle unit keyboard shortcuts "grad"', () => {
				// Arrange.
				const setValue = jest.fn();

				const props = {
					setValue,
					value: mockSizeProp( { size: 45, unit: 'deg' } ),
					bind: 'select',
					propType: createSizePropType( {
						settings: {
							available_units: [ 'deg', 'turn', 'grad', 'rad' ],
						},
					} ),
				};
				// Act.
				renderControl( <UnstableSizeControl />, props );

				const sizeInput = screen.getByRole( 'spinbutton' );

				fireEvent.keyDown( sizeInput, { key: 'g' } );
				fireEvent.keyDown( sizeInput, { key: 'r' } );

				// Assert.
				expect( setValue ).toHaveBeenCalledWith( { $$type: 'size', value: { size: 45, unit: 'grad' } } );
			} );

			it( 'should handle angle unit keyboard shortcuts "turn"', () => {
				// Arrange.
				const setValue = jest.fn();

				const props = {
					setValue,
					value: mockSizeProp( { size: 45, unit: 'deg' } ),
					bind: 'select',
					propType: createSizePropType( {
						settings: {
							available_units: [ 'deg', 'turn', 'grad', 'rad' ],
						},
					} ),
				};
				// Act.
				renderControl( <UnstableSizeControl />, props );

				const sizeInput = screen.getByRole( 'spinbutton' );

				fireEvent.keyDown( sizeInput, { key: 't' } );
				fireEvent.keyDown( sizeInput, { key: 'u' } );

				// Assert.
				expect( setValue ).toHaveBeenCalledWith( { $$type: 'size', value: { size: 45, unit: 'turn' } } );
			} );
		} );
	} );

	describe( 'Placeholder', () => {
		it( 'should prioritize prop placeholder over context placeholder', () => {
			// Arrange.
			const setValue = jest.fn();
			const units = mockLengthUnits();

			const props = {
				setValue,
				value: mockSizeProp(),
				bind: 'select',
				propType: createSizePropType( {
					settings: {
						available_units: units,
					},
				} ),
				placeholder: {
					$$type: 'size',
					value: {
						size: 100,
						unit: '%',
					},
				},
			};

			// Act.
			renderControl( <UnstableSizeControl placeholder="Mixed Values" />, props );

			const sizeInput = screen.getByRole( 'spinbutton' );

			// Assert.
			expect( sizeInput ).toHaveAttribute( 'placeholder', 'Mixed Values' );
		} );

		it( 'should use the context placeholder if the prop placeholder is not provided', () => {
			// Arrange.
			const setValue = jest.fn();
			const units = mockLengthUnits();

			const props = {
				setValue,
				value: mockSizeProp(),
				bind: 'select',
				propType: createSizePropType( {
					settings: {
						available_units: units,
					},
				} ),
				placeholder: {
					$$type: 'size',
					value: {
						size: 20,
						unit: 'em',
					},
				},
			};

			// Act.
			renderControl( <UnstableSizeControl />, props );

			const sizeInput = screen.getByRole( 'spinbutton' );
			const unitButton = screen.getByRole( 'button' );

			// Assert.
			expect( sizeInput ).toHaveAttribute( 'placeholder', '20' );
			expect( unitButton ).toHaveTextContent( 'em' );
		} );

		it( 'should prefer prop placeholder over context placeholder when value is unresolved', () => {
			// Arrange.
			const setValue = jest.fn();
			const units = mockLengthUnits();

			const props = {
				setValue,
				value: mockSizeProp(),
				bind: 'select',
				propType: createSizePropType( {
					settings: {
						available_units: units,
					},
				} ),
				placeholder: {
					$$type: 'size',
					value: {
						size: 99,
						unit: 'em',
					},
				},
			};

			// Act.
			renderControl( <UnstableSizeControl placeholder={ { size: 24, unit: 'rem' as const } } />, props );

			const sizeInput = screen.getByRole( 'spinbutton' );
			const unitButton = screen.getByRole( 'button' );

			// Assert.
			expect( sizeInput ).toHaveAttribute( 'placeholder', '24' );
			expect( unitButton ).toHaveTextContent( 'rem' );
		} );

		it( 'should show value if provided even if placeholder is available', () => {
			// Arrange.
			const setValue = jest.fn();

			const props = {
				setValue,
				value: mockSizeProp( {
					size: 149,
					unit: 'vh',
				} ),
				bind: 'select',
				disabled: true,
				propType: createSizePropType( {
					settings: {
						available_units: [ 'vh', '%' ],
					},
				} ),
				placeholder: {
					$$type: 'size',
					value: {
						size: 200,
						unit: '%',
					},
				},
			};

			// Act.
			renderControl( <UnstableSizeControl />, props );

			const sizeInput = screen.getByRole( 'spinbutton' );
			const unitButton = screen.getByRole( 'button' );

			// Assert.
			expect( sizeInput ).toHaveDisplayValue( '149' );
			expect( unitButton ).toHaveTextContent( 'vh' );
		} );

		it( 'should show no placeholder when neither prop nor bound prop placeholder is provided', () => {
			// Arrange.
			const setValue = jest.fn();
			const units = mockLengthUnits();

			const props = {
				setValue,
				value: mockSizeProp(),
				bind: 'select',
				disabled: true,
				propType: createSizePropType( {
					settings: {
						available_units: units,
					},
				} ),
			};

			// Act
			renderControl( <UnstableSizeControl />, props );

			// Assert
			const sizeInput = screen.getByRole( 'spinbutton' );
			const unitButton = screen.getByRole( 'button' );

			expect( sizeInput ).not.toHaveAttribute( 'placeholder' );
			expect( unitButton ).toHaveTextContent( 'px' );
		} );

		it( 'should use placeholder unit when value got changed', () => {
			// Arrange.
			const setValue = jest.fn();
			const units = mockLengthUnits();

			const props = {
				setValue,
				bind: 'select',
				disabled: true,
				propType: createSizePropType( {
					settings: {
						available_units: units,
					},
				} ),
				placeholder: {
					$$type: 'size',
					value: {
						size: 200,
						unit: '%',
					},
				},
			};

			// Act.
			renderControl( <UnstableSizeControl />, props );

			const sizeInput = screen.getByRole( 'spinbutton' );

			fireEvent.input( sizeInput, { target: { value: '123' } } );
			const unitButton = screen.getByRole( 'button' );

			// Assert.
			expect( sizeInput ).toHaveDisplayValue( '123' );
			expect( unitButton ).toHaveTextContent( '%' );
			expect( setValue ).toHaveBeenCalledWith( {
				$$type: 'size',
				value: {
					size: 123,
					unit: '%',
				},
			} );
		} );
	} );

	describe( 'Inherited extended unit', () => {
		const bind = 'select';

		const extendedPropType = createSizePropType( {
			settings: { available_units: [ 'px', 'rem', 'auto', 'custom' ] },
		} );

		beforeEach( () => {
			mockIsExtendedUnit.mockImplementation( ( unit ) => unit === 'auto' || unit === 'custom' );
		} );

		it.each( [
			{ size: 'calc(1px + 1rem)', unit: 'custom' },
			{ size: '', unit: 'auto' },
		] as const )( 'should not save anything when switching from inherited $unit to px', ( inherited ) => {
			// Arrange.
			const setValue = jest.fn();
			const props = {
				setValue,
				value: null,
				bind,
				propType: extendedPropType,
				placeholder: mockSizeProp( inherited ),
			};

			renderControl( <UnstableSizeControl />, props );

			// Act.
			fireEvent.click( screen.getByRole( 'button' ) );
			fireEvent.click( screen.getByText( 'PX' ) );

			// Assert.
			expect( setValue ).not.toHaveBeenCalled();
			expect( screen.getByRole( 'button' ) ).toHaveTextContent( 'px' );
		} );

		it( 'should not save the custom expression with a regular unit when leaving a local custom value', () => {
			// Arrange.
			const setValue = jest.fn();
			const props = {
				setValue,
				value: mockSizeProp( { size: 'calc(2px + 2px)', unit: 'custom' } ),
				bind,
				propType: extendedPropType,
			};

			renderControl( <UnstableSizeControl />, props );

			// Act.
			fireEvent.click( screen.getByRole( 'button' ) );
			fireEvent.click( screen.getByText( 'PX' ) );

			// Assert.
			expect( setValue ).toHaveBeenCalledTimes( 1 );
			expect( setValue ).toHaveBeenCalledWith( null );
		} );

		it( 'should show the inherited unit after leaving auto, typing, clearing and blurring', () => {
			// Arrange.
			const setValue = jest.fn();
			const props = {
				setValue,
				value: mockSizeProp( { size: '', unit: 'auto' } ),
				bind,
				propType: extendedPropType,
				placeholder: mockSizeProp( { size: 2, unit: 'rem' } ),
			};

			const { rerender } = renderControl( <UnstableSizeControl />, props );
			const setBoundValue = ( value: ReturnType< typeof mockSizeProp > | null ) =>
				rerender( <UnstableSizeControl />, { value: { [ bind ]: value } } );

			// Act.
			fireEvent.click( screen.getByRole( 'button' ) );
			fireEvent.click( screen.getByText( 'PX' ) );
			setBoundValue( null );

			fireEvent.input( screen.getByRole( 'spinbutton' ), { target: { value: '5' } } );
			setBoundValue( mockSizeProp( { size: 5, unit: 'px' } ) );

			fireEvent.input( screen.getByRole( 'spinbutton' ), { target: { value: '' } } );
			setBoundValue( mockSizeProp( { size: '', unit: 'px' } ) );

			fireEvent.blur( screen.getByRole( 'spinbutton' ) );
			setBoundValue( null );

			// Assert.
			expect( screen.getByRole( 'spinbutton' ) ).toHaveAttribute( 'placeholder', '2' );
			expect( screen.getByRole( 'button' ) ).toHaveTextContent( 'rem' );
		} );
	} );

	describe( 'Preserving the selected unit when the value is cleared', () => {
		const bind = 'select';

		const renderClearedRemControl = ( setValue: jest.Mock, placeholder?: ReturnType< typeof mockSizeProp > ) => {
			const props = {
				setValue,
				value: mockSizeProp( { size: 10, unit: 'rem' } ),
				bind,
				placeholder,
				propType: createSizePropType( {
					settings: {
						available_units: mockLengthUnits(),
					},
				} ),
			};

			const { rerender } = renderControl( <UnstableSizeControl />, props );

			fireEvent.input( screen.getByRole( 'spinbutton' ), { target: { value: '' } } );

			rerender( <UnstableSizeControl />, {
				value: { [ bind ]: mockSizeProp( { size: '', unit: 'rem' } ) },
			} );

			fireEvent.blur( screen.getByRole( 'spinbutton' ) );

			rerender( <UnstableSizeControl />, { value: { [ bind ]: null } } );
		};

		it( 'should keep the selected unit after clearing the value and blurring', () => {
			// Arrange.
			const setValue = jest.fn();

			// Act.
			renderClearedRemControl( setValue );

			// Assert.
			expect( setValue ).toHaveBeenLastCalledWith( null );
			expect( screen.getByRole( 'spinbutton' ) ).toHaveDisplayValue( '' );
			expect( screen.getByRole( 'button', { name: 'rem' } ) ).toBeInTheDocument();
		} );

		it( 'should show the inherited placeholder unit after clearing and blurring', () => {
			// Arrange.
			const setValue = jest.fn();

			// Act.
			renderClearedRemControl( setValue, mockSizeProp( { size: 0, unit: 'px' } ) );

			// Assert.
			expect( screen.getByRole( 'spinbutton' ) ).toHaveDisplayValue( '' );
			expect( screen.getByRole( 'spinbutton' ) ).toHaveAttribute( 'placeholder', '0' );
			expect( screen.getByRole( 'button', { name: 'px' } ) ).toBeInTheDocument();
		} );

		it( 'should use the preserved unit when typing a new value after clearing', () => {
			// Arrange.
			const setValue = jest.fn();

			renderClearedRemControl( setValue );

			// Act.
			fireEvent.input( screen.getByRole( 'spinbutton' ), { target: { value: '5' } } );

			// Assert.
			expect( setValue ).toHaveBeenLastCalledWith( { $$type: 'size', value: { size: 5, unit: 'rem' } } );
		} );
	} );
} );
