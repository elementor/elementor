import { createMockPropType } from 'test-utils';

import { getTagPropType, getTagPropTypeUtil, htmlTagPropTypeUtil, stringPropTypeUtil } from '../index';

describe( 'html-tag prop type', () => {
	it( 'creates html-tag prop values', () => {
		expect( htmlTagPropTypeUtil.create( 'h2' ) ).toEqual( { $$type: 'html-tag', value: 'h2' } );
	} );

	it( 'resolves the tag prop type util from plain and union prop types', () => {
		const htmlTagType = createMockPropType( { kind: 'plain', key: 'html-tag' } );
		const stringType = createMockPropType( { kind: 'plain', key: 'string' } );
		const unionWithHtmlTag = createMockPropType( {
			kind: 'union',
			prop_types: { 'html-tag': htmlTagType },
		} );

		expect( getTagPropType( unionWithHtmlTag ) ).toBe( htmlTagType );
		expect( getTagPropTypeUtil( htmlTagType ) ).toBe( htmlTagPropTypeUtil );
		expect( getTagPropTypeUtil( unionWithHtmlTag ) ).toBe( htmlTagPropTypeUtil );
		expect( getTagPropTypeUtil( stringType ) ).toBe( stringPropTypeUtil );
		expect( getTagPropTypeUtil( null ) ).toBe( stringPropTypeUtil );
	} );
} );
