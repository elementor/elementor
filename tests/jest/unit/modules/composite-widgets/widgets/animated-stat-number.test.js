import fixture from '../../../../../fixtures/animated-stat-numbers.json';
import {
	formatNumber,
	isRightToLeft,
	places,
	placesFor,
	separatorFor,
	toNumber,
} from 'elementor/modules/composite-widgets/widgets/animated-stat/animated-stat-number';

describe( 'animated stat number', () => {
	describe.each( fixture.cases )( '$name', ( { start, end, separator, rtl, places: expectedPlaces, expected } ) => {
		it( 'should show the decimal places of the number with more', () => {
			// Act & Assert.
			expect( placesFor( start, end ) ).toBe( expectedPlaces );
		} );

		it( 'should write the end number the way the server prints it', () => {
			// Act & Assert.
			expect( formatNumber( end, placesFor( start, end ), separatorFor( separator ), rtl ) ).toBe( expected );
		} );
	} );

	it.each( fixture.formats )( 'should write a passing value: $name', ( { start, end, separator, rtl, value, expected } ) => {
		// Act & Assert.
		expect( formatNumber( value, placesFor( start, end ), separatorFor( separator ), rtl ) ).toBe( expected );
	} );

	it.each( fixture.numbers )( 'should read a setting as a number: $name', ( { value, expected } ) => {
		// Act & Assert.
		expect( toNumber( value, 7 ) ).toBe( expected );
	} );

	it( 'should count the decimal places a number was typed with', () => {
		// Act & Assert.
		expect( places( 12500 ) ).toBe( 0 );
		expect( places( -4.95 ) ).toBe( 2 );
		expect( places( 1e-9 ) ).toBe( 0 );
	} );

	it( 'should use a comma for an unknown separator setting', () => {
		// Act & Assert.
		expect( separatorFor( 'tilde' ) ).toBe( ',' );
		expect( separatorFor( undefined ) ).toBe( ',' );
	} );

	it.each( [
		[ '98%', false ],
		[ '$1.2M', false ],
		[ '12 שנים', true ],
		[ '-18 מעלות', true ],
		[ '٣٠ يوم', true ],
	] )( 'should tell whether %s reads right to left', ( text, expected ) => {
		// Act & Assert.
		expect( isRightToLeft( text ) ).toBe( expected );
	} );
} );
