import { type PropType } from '../../types';
import { getTagPropType, isPhrasingHtmlTag } from '../html-tag';

const htmlTag = { kind: 'plain', key: 'html-tag', settings: { enum: [ 'div', 'h2' ] } } as unknown as PropType;

describe( 'html-tag', () => {
	it( 'returns the tag prop type when it is not wrapped', () => {
		// Act & Assert.
		expect( getTagPropType( htmlTag ) ).toBe( htmlTag );
		expect( getTagPropType( null ) ).toBeNull();
	} );

	it( 'returns the html-tag or string variant of a union', () => {
		// Arrange.
		const string = { kind: 'plain', key: 'string' };
		const overridable = { kind: 'plain', key: 'overridable' };
		const union = ( variants: Record< string, unknown > ) =>
			( { kind: 'union', prop_types: variants } ) as unknown as PropType;

		// Act & Assert.
		expect( getTagPropType( union( { 'html-tag': htmlTag, overridable } ) ) ).toBe( htmlTag );
		expect( getTagPropType( union( { string, overridable } ) ) ).toBe( string );
		expect( getTagPropType( union( { overridable } ) ) ).toBeNull();
	} );

	it( 'knows the phrasing tags', () => {
		// Act & Assert.
		expect( [ 'h1', 'p', 'span', 'button' ].every( isPhrasingHtmlTag ) ).toBe( true );
		expect( [ 'div', 'section', 'a', null ].some( isPhrasingHtmlTag ) ).toBe( false );
	} );
} );
