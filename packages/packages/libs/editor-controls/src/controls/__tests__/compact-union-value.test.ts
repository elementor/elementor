import { createMockPropType } from 'test-utils';
import { svgSrcPropTypeUtil } from '@elementor/editor-props';

import { coerceUnionPropValue, resolveUnionSchemaDefault } from '../compact-union-value';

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
					default: defaultInner,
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
} );