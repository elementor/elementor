import { createMockPropType } from 'test-utils';

import { isPropTypeCompatible } from '../prop-type-compatibility';

jest.mock( '../../sync/get-supported-units', () => ( {
	getSupportedUnits: () => [ 'px', 'em', 'rem', '%', 'vw', 'vh', 'deg' ],
} ) );

describe( 'isPropTypeCompatible', () => {
	it( 'should return "true", when assigned variable value is compatible with the prop type', () => {
		const propType = createMockPropType( {
			kind: 'union',
			prop_types: {
				size: createMockPropType( {
					kind: 'object',
					settings: {
						available_units: [ 'px', 'em', 'rem', '%', 'vw', 'vh' ],
					},
				} ),
			},
		} );

		expect( isPropTypeCompatible( propType, { value: '10px' } ) ).toBe( true );
		expect( isPropTypeCompatible( propType, { value: '10rem' } ) ).toBe( true );
		expect( isPropTypeCompatible( propType, { value: '10%' } ) ).toBe( true );
		expect( isPropTypeCompatible( propType, { value: '10vw' } ) ).toBe( true );
		expect( isPropTypeCompatible( propType, { value: '10vh' } ) ).toBe( true );
	} );

	it( 'should return "false", when assigned variable value is not compatible with the prop type', () => {
		const propType = createMockPropType( {
			kind: 'union',
			prop_types: {
				size: createMockPropType( {
					kind: 'object',
					settings: {
						available_units: [ '%' ],
					},
				} ),
			},
		} );

		expect( isPropTypeCompatible( propType, { value: '10px' } ) ).toBe( false );
		expect( isPropTypeCompatible( propType, { value: '10rem' } ) ).toBe( false );
		expect( isPropTypeCompatible( propType, { value: '10vw' } ) ).toBe( false );
		expect( isPropTypeCompatible( propType, { value: '10vh' } ) ).toBe( false );
	} );
} );
