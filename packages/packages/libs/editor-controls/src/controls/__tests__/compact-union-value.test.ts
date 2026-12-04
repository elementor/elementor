import { createMockPropType } from 'test-utils';
import { svgSrcPropTypeUtil } from '@elementor/editor-props';

import {
	coerceUnionPropValue,
	createUnionNoneValue,
	isUnionNoneValue,
	resolveUnionSchemaDefault,
	supportsUnionNoneValue,
} from '../compact-union-value';

describe( 'compact-union-value', () => {
	it( 'creates svg-src props from plain inner shapes', () => {
		const defaultSvgUrl = 'https://localhost/default-widget.svg';
		const created = svgSrcPropTypeUtil.create( {
			id: null,
			url: { $$type: 'url', value: defaultSvgUrl },
		} );
		expect( svgSrcPropTypeUtil.isValid( created ) ).toBe( true );
	} );

	it( 'coerces an unwrapped svg-src union default into a transformable prop', () => {
		const defaultSvgUrl = 'https://localhost/default-widget.svg';
		const defaultInner = {
			id: null,
			url: { $$type: 'url', value: defaultSvgUrl },
		};
		const unionPropType = createMockPropType( {
			kind: 'union',
			default: defaultInner,
			prop_types: {
				'svg-src': createMockPropType( {
					kind: 'object',
					key: 'svg-src',
					// Unwrapped on purpose: mirrors how PHP can serialize the inner svg-src default.
					default: defaultInner as never,
					shape: {
						id: createMockPropType( { kind: 'plain' } ),
						url: createMockPropType( { kind: 'plain' } ),
					},
				} ),
				icon: createMockPropType( { kind: 'object', key: 'icon' } ),
			},
		} );

		const resolved = resolveUnionSchemaDefault( unionPropType );

		expect( resolved ).toEqual( coerceUnionPropValue( unionPropType, defaultInner ) );
		expect( svgSrcPropTypeUtil.isValid( resolved ) ).toBe( true );
		const extracted = svgSrcPropTypeUtil.extract( resolved );
		expect( extracted?.url ).toEqual( defaultInner.url );
	} );

	it( 'detects unions that accept the explicit none value', () => {
		const withNone = createMockPropType( {
			kind: 'union',
			prop_types: {
				string: createMockPropType( { kind: 'plain', key: 'string', settings: { enum: [ 'none' ] } } ),
			},
		} );
		const withoutNone = createMockPropType( {
			kind: 'union',
			prop_types: { icon: createMockPropType( { kind: 'object', key: 'icon' } ) },
		} );

		expect( supportsUnionNoneValue( withNone ) ).toBe( true );
		expect( supportsUnionNoneValue( withoutNone ) ).toBe( false );
	} );

	it( 'tells the none value apart from null and other strings', () => {
		expect( isUnionNoneValue( createUnionNoneValue() ) ).toBe( true );
		expect( isUnionNoneValue( null ) ).toBe( false );
		expect( isUnionNoneValue( undefined ) ).toBe( false );
		expect( isUnionNoneValue( { $$type: 'string', value: 'other' } ) ).toBe( false );
	} );
} );
