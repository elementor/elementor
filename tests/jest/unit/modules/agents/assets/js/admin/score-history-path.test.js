import {
	buildAreaPath,
	buildMonotoneCubicPath,
	mapScoresToPoints,
} from 'elementor/modules/agents/assets/js/admin/scanner/score-history-path';

describe( 'score-history-path', () => {
	it( 'builds a flat-tangent cubic path through mapped points', () => {
		// Arrange
		const points = [
			{ x: 0, y: 10 },
			{ x: 10, y: 20 },
			{ x: 20, y: 5 },
		];

		// Act
		const path = buildMonotoneCubicPath( points );

		// Assert
		expect( path ).toBe( 'M0.00 10.00C5.00 10.00 5.00 20.00 10.00 20.00C15.00 20.00 15.00 5.00 20.00 5.00' );
	} );

	it( 'returns an empty path for an empty series', () => {
		// Arrange
		const points = [];

		// Act
		const path = buildMonotoneCubicPath( points );

		// Assert
		expect( path ).toBe( '' );
	} );

	it( 'closes a line into an area down to the baseline', () => {
		// Arrange
		const line = 'M0.00 10.00C5.00 10.00 5.00 20.00 10.00 20.00';

		// Act
		const area = buildAreaPath( line, 0, 10, 100 );

		// Assert
		expect( area ).toBe( 'M0.00 10.00C5.00 10.00 5.00 20.00 10.00 20.00L10.00 100.00L0.00 100.00Z' );
	} );

	it( 'maps scores onto the plot rectangle', () => {
		// Arrange
		const scores = [ 0, 50, 100 ];

		// Act
		const points = mapScoresToPoints( scores, {
			x0: 0,
			x1: 100,
			y0: 100,
			y1: 0,
		} );

		// Assert
		expect( points ).toEqual( [
			{ x: 0, y: 100 },
			{ x: 50, y: 50 },
			{ x: 100, y: 0 },
		] );
	} );
} );
