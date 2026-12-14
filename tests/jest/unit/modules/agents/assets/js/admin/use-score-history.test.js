import { act, renderHook, waitFor } from '@testing-library/react';

import { fetchScoreHistory } from 'elementor/modules/agents/assets/js/admin/api';
import {
	SCORE_HISTORY_RANGE_30D,
	SCORE_HISTORY_RANGE_7D,
	SCORE_HISTORY_RANGE_CUSTOM,
} from 'elementor/modules/agents/assets/js/admin/scanner/scanner-constants';
import { useScoreHistory } from 'elementor/modules/agents/assets/js/admin/scanner/use-score-history';

jest.mock( 'elementor/modules/agents/assets/js/admin/api', () => ( {
	fetchScoreHistory: jest.fn(),
} ) );

const SAMPLE_PAYLOAD = {
	range: SCORE_HISTORY_RANGE_7D,
	points: [
		{ scannedAt: '2026-12-01T00:00:00Z', score: 40 },
		{ scannedAt: '2026-12-07T00:00:00Z', score: 55 },
	],
	average: 33,
};

describe( 'useScoreHistory', () => {
	beforeEach( () => {
		fetchScoreHistory.mockReset();
	} );

	it( 'does not fetch when the feature is disabled', async () => {
		// Arrange
		fetchScoreHistory.mockResolvedValue( SAMPLE_PAYLOAD );

		// Act
		const { result } = renderHook( () => useScoreHistory( { enabled: false } ) );

		// Assert
		expect( result.current.status ).toBe( 'idle' );
		expect( fetchScoreHistory ).not.toHaveBeenCalled();
	} );

	it( 'loads score history for the selected range', async () => {
		// Arrange
		fetchScoreHistory.mockResolvedValue( SAMPLE_PAYLOAD );

		// Act
		const { result } = renderHook( () => useScoreHistory( {
			enabled: true,
			range: SCORE_HISTORY_RANGE_7D,
		} ) );

		await waitFor( () => expect( result.current.isReady ).toBe( true ) );

		// Assert
		expect( fetchScoreHistory ).toHaveBeenCalledWith( expect.objectContaining( {
			range: SCORE_HISTORY_RANGE_7D,
		} ) );
		expect( result.current.data ).toEqual( SAMPLE_PAYLOAD );
	} );

	it( 'refetches when the range changes and waits for a custom range', async () => {
		// Arrange
		fetchScoreHistory.mockResolvedValue( SAMPLE_PAYLOAD );

		// Act
		const { result, rerender } = renderHook(
			( props ) => useScoreHistory( props ),
			{
				initialProps: {
					enabled: true,
					range: SCORE_HISTORY_RANGE_7D,
					customFrom: null,
					customTo: null,
				},
			},
		);

		await waitFor( () => expect( result.current.isReady ).toBe( true ) );

		await act( async () => {
			rerender( {
				enabled: true,
				range: SCORE_HISTORY_RANGE_CUSTOM,
				customFrom: null,
				customTo: null,
			} );
		} );

		expect( result.current.status ).toBe( 'idle' );

		await act( async () => {
			rerender( {
				enabled: true,
				range: SCORE_HISTORY_RANGE_CUSTOM,
				customFrom: '2026-11-01',
				customTo: '2026-12-01',
			} );
		} );

		await waitFor( () => expect( result.current.isReady ).toBe( true ) );

		await act( async () => {
			rerender( {
				enabled: true,
				range: SCORE_HISTORY_RANGE_30D,
				customFrom: '2026-11-01',
				customTo: '2026-12-01',
			} );
		} );

		await waitFor( () => expect( fetchScoreHistory ).toHaveBeenCalledWith( expect.objectContaining( {
			range: SCORE_HISTORY_RANGE_30D,
		} ) ) );

		// Assert
		expect( fetchScoreHistory ).toHaveBeenCalledWith( expect.objectContaining( {
			range: SCORE_HISTORY_RANGE_CUSTOM,
			from: '2026-11-01',
			to: '2026-12-01',
		} ) );
	} );
} );
