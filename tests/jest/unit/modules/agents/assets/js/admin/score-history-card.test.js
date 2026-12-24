import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import {
	DirectionProvider,
	LocalizationProvider,
	ThemeProvider,
} from '@elementor/ui';

import {
	TARGET_LOCATION_SCORE_HISTORY,
	TARGET_NAME_RESCAN,
} from 'elementor/modules/agents/assets/js/admin/analytics/agent-ready-events';
import {
	filterHistoryByRange,
	ScoreHistoryCard,
} from 'elementor/modules/agents/assets/js/admin/scanner/components/score-history-card';
import {
	SCORE_HISTORY_RANGE_1M,
	SCORE_HISTORY_RANGE_3M,
	SCORE_HISTORY_RANGE_ALL,
} from 'elementor/modules/agents/assets/js/admin/scanner/scanner-constants';

const NOW = Date.parse( '2026-12-15T12:00:00Z' );

const HISTORY = [
	{ scannedAt: '2026-06-01T00:00:00Z', score: 30 },
	{ scannedAt: '2026-10-01T00:00:00Z', score: 45 },
	{ scannedAt: '2026-11-20T00:00:00Z', score: 60 },
	{ scannedAt: '2026-12-10T00:00:00Z', score: 72 },
];

const SCORE_TIERS = { lowMax: 30, highMin: 80 };

const originalInsertRule = CSSStyleSheet.prototype.insertRule;

beforeAll( () => {
	CSSStyleSheet.prototype.insertRule = () => 0;
	window.elementorAgentsReadyConfig = { scanner: { scoreTiers: SCORE_TIERS } };
} );

afterAll( () => {
	CSSStyleSheet.prototype.insertRule = originalInsertRule;
	delete window.elementorAgentsReadyConfig;
} );

const renderCard = ( props = {} ) => render(
	<DirectionProvider rtl={ false }>
		<LocalizationProvider>
			<ThemeProvider colorScheme="light" palette="argon-beta">
				<ScoreHistoryCard enabled history={ HISTORY } { ...props } />
			</ThemeProvider>
		</LocalizationProvider>
	</DirectionProvider>,
);

describe( 'filterHistoryByRange', () => {
	it( 'keeps points inside the window plus the last scan before it', () => {
		// Act
		const oneMonth = filterHistoryByRange( HISTORY, SCORE_HISTORY_RANGE_1M, NOW );
		const threeMonths = filterHistoryByRange( HISTORY, SCORE_HISTORY_RANGE_3M, NOW );

		// Assert
		expect( oneMonth.map( ( point ) => point.score ) ).toEqual( [ 45, 60, 72 ] );
		expect( threeMonths.map( ( point ) => point.score ) ).toEqual( [ 30, 45, 60, 72 ] );
	} );

	it( 'returns every point for the All range', () => {
		// Act
		const all = filterHistoryByRange( HISTORY, SCORE_HISTORY_RANGE_ALL, NOW );

		// Assert
		expect( all ).toEqual( HISTORY );
	} );

	it( 'sorts unsorted history before picking lastBeforeRange', () => {
		// Arrange
		const unsorted = [
			{ scannedAt: '2026-12-10T00:00:00Z', score: 72 },
			{ scannedAt: '2026-06-01T00:00:00Z', score: 30 },
			{ scannedAt: '2026-11-20T00:00:00Z', score: 60 },
			{ scannedAt: '2026-10-01T00:00:00Z', score: 45 },
		];

		// Act
		const oneMonth = filterHistoryByRange( unsorted, SCORE_HISTORY_RANGE_1M, NOW );

		// Assert
		expect( oneMonth.map( ( point ) => point.score ) ).toEqual( [ 45, 60, 72 ] );
	} );
} );

describe( 'ScoreHistoryCard', () => {
	beforeEach( () => {
		jest.useFakeTimers( { now: NOW } );
	} );

	afterEach( () => {
		jest.useRealTimers();
	} );

	it( 'does not render when the feature flag is off', () => {
		// Act
		renderCard( { enabled: false } );

		// Assert
		expect( screen.queryByTestId( 'score-history-card' ) ).toBeNull();
	} );

	it( 'offers only the 1M, 3M and All ranges with 1M selected', () => {
		// Act
		renderCard();

		// Assert
		const group = screen.getByRole( 'group', { name: 'Time range' } );
		const chips = Array.from( group.querySelectorAll( '[aria-pressed]' ) );

		expect( chips.map( ( chip ) => chip.textContent ) ).toEqual( [ '1M', '3M', 'All' ] );
		expect( screen.getByRole( 'button', { name: '1M' } ) ).toHaveAttribute( 'aria-pressed', 'true' );
		expect( screen.queryByText( 'Custom' ) ).toBeNull();
	} );

	it( 'switches the selected range when a chip is clicked', () => {
		// Arrange
		renderCard();

		// Act
		fireEvent.click( screen.getByRole( 'button', { name: 'All' } ) );

		// Assert
		expect( screen.getByRole( 'button', { name: 'All' } ) ).toHaveAttribute( 'aria-pressed', 'true' );
		expect( screen.getByRole( 'button', { name: '1M' } ) ).toHaveAttribute( 'aria-pressed', 'false' );
	} );

	it( 'shows a Score legend without an Average series', () => {
		// Act
		renderCard();

		// Assert
		expect( screen.getByText( 'Score' ) ).toBeInTheDocument();
		expect( screen.queryByText( 'Average' ) ).toBeNull();
		expect( screen.queryByText( /average site/i ) ).toBeNull();
	} );

	it( 'shows the hovered scan score in a tooltip', () => {
		// Arrange
		renderCard( { history: HISTORY.slice( 2 ) } );

		// Act
		fireEvent.mouseMove( screen.getByTestId( 'score-history-hover-area' ), { clientX: 0 } );

		// Assert
		expect( screen.getByText( '60 / 100' ) ).toBeInTheDocument();
	} );

	it( 'groups same-day scans into one tooltip highlighting the last scan', () => {
		// Arrange
		const history = [
			{ scannedAt: '2026-12-09T09:12:00Z', score: 64 },
			{ scannedAt: '2026-12-09T13:40:00Z', score: 68 },
			{ scannedAt: '2026-12-09T17:05:00Z', score: 72 },
			{ scannedAt: '2026-12-10T10:00:00Z', score: 80 },
		];
		renderCard( { history } );

		// Act
		fireEvent.mouseMove( screen.getByTestId( 'score-history-hover-area' ), { clientX: 0 } );

		// Assert
		expect( screen.getByText( 'Dec 9 · 3 scans' ) ).toBeInTheDocument();
		expect( screen.getByText( '72 / 100' ) ).toBeInTheDocument();
		expect( screen.getByText( '09:12' ) ).toBeInTheDocument();
		expect( screen.getByText( '13:40' ) ).toBeInTheDocument();
		expect( screen.getByText( '17:05' ) ).toBeInTheDocument();
	} );

	it( 'shows the empty state when the range has fewer than two points', () => {
		// Act
		renderCard( { history: HISTORY.slice( 0, 1 ), onRescan: jest.fn() } );

		// Assert
		expect( screen.getByText( 'Your starting point is set' ) ).toBeInTheDocument();
		expect( screen.getByRole( 'button', { name: 'Rescan site' } ) ).toBeInTheDocument();
	} );

	it( 'passes score-history analytics params when Rescan is clicked', () => {
		// Arrange
		const onRescan = jest.fn();
		renderCard( { history: HISTORY.slice( 0, 1 ), onRescan } );

		// Act
		fireEvent.click( screen.getByRole( 'button', { name: 'Rescan site' } ) );

		// Assert
		expect( onRescan ).toHaveBeenCalledWith( {
			targetName: TARGET_NAME_RESCAN,
			targetLocation: TARGET_LOCATION_SCORE_HISTORY,
		} );
	} );
} );
