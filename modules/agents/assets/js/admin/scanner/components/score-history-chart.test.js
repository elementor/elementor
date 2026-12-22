import { SCORE_HISTORY_CHART } from '../scanner-constants';
import {
	formatShortDate,
	formatTime,
	getTickAnchor,
	getXTicks,
	groupScansByDay,
} from './score-history-chart';

describe( 'groupScansByDay', () => {
	it( 'groups scans by UTC calendar day and keeps the last scan as the day point', () => {
		// Arrange
		const points = [
			{ scannedAt: '2026-12-09T09:12:00Z', score: 64 },
			{ scannedAt: '2026-12-09T17:05:00Z', score: 72 },
			{ scannedAt: '2026-12-10T10:00:00Z', score: 80 },
		];

		// Act
		const days = groupScansByDay( points );

		// Assert
		expect( days ).toHaveLength( 2 );
		expect( days[ 0 ].scannedAt ).toBe( '2026-12-09T17:05:00Z' );
		expect( days[ 0 ].score ).toBe( 72 );
		expect( days[ 0 ].scans ).toHaveLength( 2 );
		expect( days[ 1 ].scannedAt ).toBe( '2026-12-10T10:00:00Z' );
		expect( days[ 1 ].scans ).toHaveLength( 1 );
	} );

	it( 'splits scans across the UTC day boundary', () => {
		// Arrange
		const points = [
			{ scannedAt: '2026-12-09T23:30:00Z', score: 50 },
			{ scannedAt: '2026-12-10T00:15:00Z', score: 55 },
		];

		// Act
		const days = groupScansByDay( points );

		// Assert
		expect( days ).toHaveLength( 2 );
		expect( days[ 0 ].scannedAt ).toBe( '2026-12-09T23:30:00Z' );
		expect( days[ 1 ].scannedAt ).toBe( '2026-12-10T00:15:00Z' );
	} );
} );

describe( 'getXTicks', () => {
	it( 'keeps ticks that are far enough apart and replaces the previous tick with the last point when needed', () => {
		// Arrange
		const points = [
			{ x: 0, scannedAt: '2026-01-01T00:00:00Z' },
			{ x: 40, scannedAt: '2026-01-02T00:00:00Z' },
			{ x: 80, scannedAt: '2026-01-03T00:00:00Z' },
			{ x: 100, scannedAt: '2026-01-04T00:00:00Z' },
		];
		const minSpacing = 50;

		// Act
		const ticks = getXTicks( points, minSpacing );

		// Assert
		expect( ticks.map( ( tick ) => tick.scannedAt ) ).toEqual( [
			'2026-01-01T00:00:00Z',
			'2026-01-04T00:00:00Z',
		] );
	} );
} );

describe( 'getTickAnchor', () => {
	it( 'anchors near the left edge as start', () => {
		// Act / Assert
		expect( getTickAnchor( 5, SCORE_HISTORY_CHART.fallbackWidth ) ).toBe( 'start' );
	} );

	it( 'anchors near the right edge as end', () => {
		// Act / Assert
		expect( getTickAnchor( SCORE_HISTORY_CHART.fallbackWidth - 5, SCORE_HISTORY_CHART.fallbackWidth ) ).toBe( 'end' );
	} );

	it( 'anchors mid-chart ticks as middle', () => {
		// Act / Assert
		expect( getTickAnchor( SCORE_HISTORY_CHART.fallbackWidth / 2, SCORE_HISTORY_CHART.fallbackWidth ) ).toBe( 'middle' );
	} );
} );

describe( 'formatShortDate', () => {
	it( 'formats UTC month and day', () => {
		// Act / Assert
		expect( formatShortDate( '2026-12-09T23:30:00Z' ) ).toBe( 'Dec 9' );
		expect( formatShortDate( '2026-01-01T00:00:00Z' ) ).toBe( 'Jan 1' );
	} );

	it( 'returns an empty string for invalid dates', () => {
		// Act / Assert
		expect( formatShortDate( 'not-a-date' ) ).toBe( '' );
	} );
} );

describe( 'formatTime', () => {
	it( 'formats UTC hours and minutes', () => {
		// Act / Assert
		expect( formatTime( '2026-12-09T09:12:00Z' ) ).toBe( '09:12' );
		expect( formatTime( '2026-12-09T23:05:00Z' ) ).toBe( '23:05' );
	} );

	it( 'returns an empty string for invalid dates', () => {
		// Act / Assert
		expect( formatTime( 'not-a-date' ) ).toBe( '' );
	} );
} );
