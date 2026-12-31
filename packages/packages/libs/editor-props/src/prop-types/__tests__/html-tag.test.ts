import { createMockPropType } from 'test-utils';

import {
	getTagPropType,
	getTagPropTypeUtil,
	headingHtmlTagPropTypeUtil,
	htmlTagPropTypeUtil,
	stringPropTypeUtil,
} from '../index';

describe( 'html-tag prop types', () => {
	it( 'creates html-tag and heading-html-tag prop values', () => {
		expect( htmlTagPropTypeUtil.create( 'h2' ) ).toEqual( { $$type: 'html-tag', value: 'h2' } );
		expect( headingHtmlTagPropTypeUtil.create( 'span' ) ).toEqual( { $$type: 'heading-html-tag', value: 'span' } );
	} );

	it( 'resolves the tag prop type util from plain and union prop types', () => {
		const htmlTagType = createMockPropType( { kind: 'plain', key: 'html-tag' } );
		const headingTagType = createMockPropType( { kind: 'plain', key: 'heading-html-tag' } );
		const stringType = createMockPropType( { kind: 'plain', key: 'string' } );
		const unionWithHtmlTag = createMockPropType( {
			kind: 'union',
			prop_types: { 'html-tag': htmlTagType },
		} );
		const unionWithHeadingTag = createMockPropType( {
			kind: 'union',
			prop_types: { 'heading-html-tag': headingTagType },
		} );

		expect( getTagPropType( unionWithHtmlTag ) ).toBe( htmlTagType );
		expect( getTagPropType( unionWithHeadingTag ) ).toBe( headingTagType );
		expect( getTagPropTypeUtil( htmlTagType ) ).toBe( htmlTagPropTypeUtil );
		expect( getTagPropTypeUtil( unionWithHtmlTag ) ).toBe( htmlTagPropTypeUtil );
		expect( getTagPropTypeUtil( headingTagType ) ).toBe( headingHtmlTagPropTypeUtil );
		expect( getTagPropTypeUtil( unionWithHeadingTag ) ).toBe( headingHtmlTagPropTypeUtil );
		expect( getTagPropTypeUtil( stringType ) ).toBe( stringPropTypeUtil );
		expect( getTagPropTypeUtil( null ) ).toBe( stringPropTypeUtil );
	} );
} );
