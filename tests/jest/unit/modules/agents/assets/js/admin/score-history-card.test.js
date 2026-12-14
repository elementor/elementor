import '@testing-library/jest-dom';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
	DirectionProvider,
	LocalizationProvider,
	ThemeProvider,
} from '@elementor/ui';

import { fetchScoreHistory } from 'elementor/modules/agents/assets/js/admin/api';
import { ScoreHistoryCard } from 'elementor/modules/agents/assets/js/admin/scanner/components/score-history-card';
import {
	SCORE_HISTORY_RANGE_30D,
	SCORE_HISTORY_RANGE_7D,
} from 'elementor/modules/agents/assets/js/admin/scanner/scanner-constants';

jest.mock( 'elementor/modules/agents/assets/js/admin/api', () => ( {
	fetchScoreHistory: jest.fn(),
} ) );

const SAMPLE_PAYLOAD = {
	range: SCORE_HISTORY_RANGE_7D,
	points: [
		{ scannedAt: '2026-12-01T00:00:00Z', score: 40 },
		{ scannedAt: '2026-12-04T00:00:00Z', score: 48 },
		{ scannedAt: '2026-12-07T00:00:00Z', score: 55 },
	],
	average: 33,
};

const originalInsertRule = CSSStyleSheet.prototype.insertRule;

beforeAll( () => {
	CSSStyleSheet.prototype.insertRule = () => 0;
} );

afterAll( () => {
	CSSStyleSheet.prototype.insertRule = originalInsertRule;
} );

const renderCard = ( props = {} ) => render(
	<DirectionProvider rtl={ false }>
		<LocalizationProvider>
			<ThemeProvider colorScheme="light" palette="argon-beta">
				<ScoreHistoryCard enabled { ...props } />
			</ThemeProvider>
		</LocalizationProvider>
	</DirectionProvider>,
);

describe( 'ScoreHistoryCard', () => {
	beforeEach( () => {
		fetchScoreHistory.mockReset();
		fetchScoreHistory.mockResolvedValue( SAMPLE_PAYLOAD );
	} );

	it( 'does not render when the feature flag is off', () => {
		// Arrange / Act
		render(
			<DirectionProvider rtl={ false }>
				<LocalizationProvider>
					<ThemeProvider colorScheme="light" palette="argon-beta">
						<ScoreHistoryCard enabled={ false } />
					</ThemeProvider>
				</LocalizationProvider>
			</DirectionProvider>,
		);

		// Assert
		expect( screen.queryByTestId( 'score-history-card' ) ).toBeNull();
		expect( fetchScoreHistory ).not.toHaveBeenCalled();
	} );

	it( 'renders the progress card and switches ranges', async () => {
		// Arrange / Act
		renderCard();

		await waitFor( () => expect( screen.getByTestId( 'score-history-card' ) ).toBeInTheDocument() );
		expect( screen.getByText( 'Progress' ) ).toBeInTheDocument();
		expect( fetchScoreHistory ).toHaveBeenCalledWith( expect.objectContaining( {
			range: SCORE_HISTORY_RANGE_7D,
		} ) );

		await act( async () => {
			fireEvent.click( screen.getByRole( 'button', { name: '30d' } ) );
		} );

		await waitFor( () => expect( fetchScoreHistory ).toHaveBeenCalledWith( expect.objectContaining( {
			range: SCORE_HISTORY_RANGE_30D,
		} ) ) );
	} );

	it( 'opens a custom range popover with from and to date fields', async () => {
		// Arrange / Act
		renderCard();

		await waitFor( () => expect( screen.getByTestId( 'score-history-card' ) ).toBeInTheDocument() );

		await act( async () => {
			fireEvent.click( screen.getByRole( 'button', { name: 'Custom' } ) );
		} );

		// Assert
		expect( screen.getByText( 'Custom range' ) ).toBeInTheDocument();
		expect( screen.getByRole( 'button', { name: 'Apply' } ) ).toBeDisabled();
		expect( screen.getByLabelText( 'From' ) ).toBeInTheDocument();
		expect( screen.getByLabelText( 'To' ) ).toBeInTheDocument();
	} );

	it( 'shows the empty state when fewer than two points are returned', async () => {
		// Arrange
		fetchScoreHistory.mockResolvedValue( {
			...SAMPLE_PAYLOAD,
			points: [ { scannedAt: '2026-12-07T00:00:00Z', score: 55 } ],
		} );

		// Act
		renderCard( { onRescan: jest.fn() } );

		// Assert
		await waitFor( () => expect( screen.getByText( 'Your starting point is set' ) ).toBeInTheDocument() );
		expect( screen.getByRole( 'button', { name: 'Rescan site' } ) ).toBeInTheDocument();
	} );
} );
