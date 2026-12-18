import { createMockPropType } from 'test-utils';

import { isCoreAtLeast } from '../is-core-at-least';
import { getAvailableUnits, getDefaultUnit } from '../settings';

jest.mock( '../is-core-at-least', () => ( {
	isCoreAtLeast: jest.fn(),
} ) );

describe( 'getAvailableUnits', () => {
	beforeEach( () => {
		jest.mocked( isCoreAtLeast ).mockReturnValue( true );

		jest.clearAllMocks();
	} );

	it( 'should return all units when no propType is provided', () => {
		const result = getAvailableUnits();

		expect( result ).toEqual( [ 'px', '%', 'em', 'rem', 'ch', 'vw', 'vh', 's', 'ms', 'auto', 'custom' ] );
	} );

	it( 'should return specified units when available_units is provided', () => {
		const propType = createMockPropType( {
			kind: 'union',
			prop_types: {
				size: createMockPropType( {
					key: 'size',
					kind: 'object',
					settings: { available_units: [ 'px', '%' ] },
				} ),
			},
		} );

		const result = getAvailableUnits( propType );

		expect( result ).toEqual( [ 'px', '%' ] );
	} );

	it( 'should return all units when propType is not a union type', () => {
		const propType = createMockPropType( {
			kind: 'plain',
			key: 'test',
			settings: { available_units: [ 'px', '%' ] },
		} );

		const result = getAvailableUnits( propType );

		expect( result ).toEqual( [ 'px', '%', 'em', 'rem', 'ch', 'vw', 'vh', 's', 'ms', 'auto', 'custom' ] );
	} );

	it( 'should fall back to a non-"size" size-like branch when the union has no "size" key (e.g. grid-track-size)', () => {
		const propType = createMockPropType( {
			kind: 'union',
			prop_types: {
				string: createMockPropType( { key: 'string', kind: 'plain' } ),
				'grid-track-size': createMockPropType( {
					key: 'grid-track-size',
					kind: 'object',
					settings: { available_units: [ 'fr', 'custom' ] },
				} ),
			},
		} );

		const result = getAvailableUnits( propType );

		expect( result ).toEqual( [ 'fr', 'custom' ] );
	} );

	it( 'should return all units when the union has no size-like branch', () => {
		const propType = createMockPropType( {
			kind: 'union',
			prop_types: {
				string: createMockPropType( { key: 'string', kind: 'plain' } ),
			},
		} );

		const result = getAvailableUnits( propType );

		expect( result ).toEqual( [ 'px', '%', 'em', 'rem', 'ch', 'vw', 'vh', 's', 'ms', 'auto', 'custom' ] );
	} );

	it( 'should not return custom units if core version is below 3.35', () => {
		jest.mocked( isCoreAtLeast ).mockReturnValue( false );

		const result = getAvailableUnits();

		expect( result ).toEqual( [ 'px', '%', 'em', 'rem', 'ch', 'vw', 'vh', 's', 'ms', 'auto' ] );
	} );
} );

describe( 'getDefaultUnit', () => {
	it( 'should return DEFAULT_UNIT when no propType is provided', () => {
		const result = getDefaultUnit();

		expect( result ).toBe( 'px' );
	} );

	it( 'should return specified default_unit when provided', () => {
		const propType = createMockPropType( {
			kind: 'union',
			prop_types: {
				size: createMockPropType( {
					key: 'size',
					kind: 'object',
					settings: { default_unit: 'em' },
				} ),
			},
		} );

		const result = getDefaultUnit( propType );

		expect( result ).toBe( 'em' );
	} );

	it( 'should return DEFAULT_UNIT when propType is not a union type', () => {
		const propType = createMockPropType( {
			kind: 'plain',
			key: 'test',
			settings: { default_unit: 'em' },
		} );

		const result = getDefaultUnit( propType );

		expect( result ).toBe( 'px' );
	} );
} );
