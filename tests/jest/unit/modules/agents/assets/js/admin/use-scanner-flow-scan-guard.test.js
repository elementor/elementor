import { act, renderHook } from '@testing-library/react';

import { runSiteScan } from 'elementor/modules/agents/assets/js/admin/api';
import { useScannerFlow } from 'elementor/modules/agents/assets/js/admin/scanner/use-scanner-flow';

jest.mock( '@wordpress/i18n', () => ( {
	__: ( text ) => text,
	sprintf: ( format ) => format,
} ) );

jest.mock( 'elementor/modules/agents/assets/js/admin/api', () => ( {
	activateAgentsReady: jest.fn(),
	applyCheckFix: jest.fn(),
	fetchPoppyStatus: jest.fn(),
	runSiteScan: jest.fn(),
	saveAgentReadySettings: jest.fn(),
	undoCheckFix: jest.fn(),
} ) );

jest.mock( 'elementor/modules/agents/assets/js/admin/scanner/open-angie', () => ( {
	deliverPendingAngiePrompt: jest.fn(),
	openAngieWithPrompt: jest.fn(),
} ) );

const initialScan = {
	score: 50,
	ranAt: '2026-12-22T10:00:00Z',
	retryAt: null,
	stages: [],
	checks: [],
	passingChecks: [],
	notApplicableChecks: [],
	outsideScan: { status: 'ok', reason: null },
	activation: { scoreAfter: null },
};

describe( 'useScannerFlow scan guard', () => {
	it( 'starts only one scan when a rescan is requested twice while one is running', async () => {
		// Arrange
		runSiteScan.mockReturnValue( new Promise( () => {} ) );
		const { result } = renderHook( () => useScannerFlow( { initialScan, isActivated: true } ) );

		// Act
		await act( async () => {
			result.current.startScan( {} );
			result.current.startScan( {} );
		} );

		// Assert
		expect( runSiteScan ).toHaveBeenCalledTimes( 1 );
	} );
} );
