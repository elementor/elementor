import { colorVariablePropTypeUtil } from '../../prop-types/color-variable-prop-type';
import { fontVariablePropTypeUtil } from '../../prop-types/font-variable-prop-type';
import { GLOBAL_CUSTOM_SIZE_VARIABLE_KEY, sizeVariablePropTypeUtil } from '../../prop-types/size-variable-prop-type';
import { registerVariableTypes } from '../../register-variable-types';
import { filterByType, getTypeFilterOptions } from '../filter-by-type';

const color = { label: 'primary', value: '#ff0000', type: colorVariablePropTypeUtil.key };
const font = { label: 'heading', value: 'Roboto', type: fontVariablePropTypeUtil.key };
const size = { label: 'gap', value: '10px', type: sizeVariablePropTypeUtil.key };
const customSize = { label: 'fluid', value: 'clamp(1rem, 2vw, 3rem)', type: GLOBAL_CUSTOM_SIZE_VARIABLE_KEY };
const unknown = { label: 'unknown', value: 'x', type: 'unregistered-type' };

describe( 'filter-by-type', () => {
	beforeAll( () => {
		registerVariableTypes();
	} );

	describe( 'filterByType', () => {
		it.each( [
			{
				title: 'all variables when no type is selected',
				selected: [],
				expected: [ color, font, size, customSize ],
			},
			{ title: 'only variables of the selected type', selected: [ 'color' ], expected: [ color ] },
			{ title: 'variables of any selected type', selected: [ 'color', 'font' ], expected: [ color, font ] },
			{ title: 'regular and custom sizes for size', selected: [ 'size' ], expected: [ size, customSize ] },
		] )( 'should return $title', ( { selected, expected } ) => {
			// Act
			const result = filterByType( [ color, font, size, customSize ], selected );

			// Assert
			expect( result ).toEqual( expected );
		} );

		it( 'should exclude variables of an unregistered type when a filter is active', () => {
			// Act
			const result = filterByType( [ color, unknown ], [ 'color' ] );

			// Assert
			expect( result ).toEqual( [ color ] );
		} );
	} );

	describe( 'getTypeFilterOptions', () => {
		it( 'should return one option per registered variable type with its count', () => {
			// Act
			const options = getTypeFilterOptions( { a: color, b: size, c: customSize } );

			// Assert
			expect( options ).toEqual( [
				{ type: 'color', label: 'Color', count: 1 },
				{ type: 'font', label: 'Font', count: 0 },
				{ type: 'size', label: 'Size', count: 2 },
			] );
		} );
	} );
} );
