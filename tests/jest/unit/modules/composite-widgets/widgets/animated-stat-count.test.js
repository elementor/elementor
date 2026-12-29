import { cubicBezier, ease } from 'elementor/modules/composite-widgets/widgets/animated-stat/animated-stat-count';

describe( 'animated stat count', () => {
	it( 'should ease in and out, from 0 to 1', () => {
		// Act & Assert.
		expect( ease( 0 ) ).toBe( 0 );
		expect( ease( 0.5 ) ).toBeCloseTo( 0.5, 5 );
		expect( ease( 0.25 ) ).toBeLessThan( 0.25 );
		expect( ease( 0.75 ) ).toBeGreaterThan( 0.75 );
		expect( ease( 1 ) ).toBe( 1 );
	} );

	it( 'should match a known point of a CSS cubic-bezier curve', () => {
		// Arrange.
		const cssEase = cubicBezier( 0.25, 0.1, 0.25, 1 );

		// Act & Assert.
		expect( cssEase( 0.5 ) ).toBeCloseTo( 0.8024, 3 );
	} );
} );
