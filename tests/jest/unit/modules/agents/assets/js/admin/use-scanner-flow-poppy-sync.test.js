import { act, renderHook } from '@testing-library/react';

import { activateAgentsReady, applyCheckFix, fetchPoppyStatus, runSiteScan, saveAgentReadySettings, undoCheckFix } from 'elementor/modules/agents/assets/js/admin/api';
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

const LIVE_STATUS = { state: 'live', reason: null, message: '' };

const OFF_STATUS = { state: 'off', reason: null, message: '' };

const SCAN_WITH_POPPY_ROW = {
	score: 50,
	ranAt: '2026-12-22T10:00:00Z',
	retryAt: null,
	stages: [],
	checks: [ { id: 'pap-discovery', state: 'not-set-up' } ],
	passingChecks: [],
	notApplicableChecks: [],
	outsideScan: { status: 'ok', reason: null },
	activation: { scoreAfter: null },
};

const renderFlow = ( { isActivated = true } = {} ) => renderHook( () => useScannerFlow( {
	isActivated,
	agentDiscoveryConfig: { enabled: false, poppy: { enabled: false } },
} ) );

describe( 'useScannerFlow Poppy sync', () => {
	beforeEach( () => {
		activateAgentsReady.mockResolvedValue();
		applyCheckFix.mockResolvedValue();
		runSiteScan.mockReturnValue( new Promise( () => {} ) );
		saveAgentReadySettings.mockResolvedValue();
		fetchPoppyStatus.mockResolvedValue( { status: null } );
	} );

	afterEach( () => {
		jest.clearAllMocks();
		jest.useRealTimers();
	} );

	it.each( [
		[ 'a discovery check is enabled', true, ( flow ) => flow.setCheckEnabled( { id: 'agent-discovery' }, true ) ],
		[ 'Agent access is turned back on', true, ( flow ) => flow.turnAgentAccessBackOn() ],
		[ 'Agent Ready is activated', false, ( flow ) => flow.activate() ],
	] )( 'shows Poppy on when %s', async ( name, isActivated, turnDiscoveryOn ) => {
		// Arrange
		jest.useFakeTimers();
		const { result } = renderFlow( { isActivated } );

		// Act
		await act( async () => {
			turnDiscoveryOn( result.current );
			await jest.runAllTimersAsync();
		} );

		// Assert
		expect( result.current.isPoppyEnabled ).toBe( true );
	} );

	it( 'keeps Poppy off when enabling a discovery check fails', async () => {
		// Arrange
		applyCheckFix.mockRejectedValue( new Error( 'Save failed' ) );
		const { result } = renderFlow();

		// Act
		await act( async () => result.current.setCheckEnabled( { id: 'agent-discovery' }, true ) );

		// Assert
		expect( result.current.isPoppyEnabled ).toBe( false );
	} );

	it( 'saves only Poppy and leaves discovery off after Create for me and Undo', async () => {
		// Arrange
		const { result } = renderFlow();

		// Act
		await act( () => result.current.applyPoppyFix() );
		const isAccessOnAfterFix = result.current.isAgentAccessOn;
		await act( () => result.current.undoPoppyFix() );

		// Assert
		expect( saveAgentReadySettings.mock.calls ).toEqual( [
			[ { agent_discovery: { poppy_enabled: true } } ],
			[ { agent_discovery: { poppy_enabled: false } } ],
		] );
		expect( result.current.moduleEnabled.agent_discovery ).toBe( false );
		expect( isAccessOnAfterFix ).toBe( true );
		expect( result.current.isAgentAccessOn ).toBe( false );
	} );

	it( 'shows Poppy off when a discovery check is turned off', async () => {
		// Arrange
		undoCheckFix.mockResolvedValue();
		const { result } = renderHook( () => useScannerFlow( {
			isActivated: true,
			agentDiscoveryConfig: { enabled: true, poppy: { enabled: true } },
		} ) );

		// Act
		await act( async () => result.current.setCheckEnabled( { id: 'agent-discovery' }, false ) );

		// Assert
		expect( result.current.isPoppyEnabled ).toBe( false );
	} );

	it.each( [ 'checks', 'passingChecks', 'notApplicableChecks' ] )( 'loads the Poppy status when the discovery row is in %s', async ( list ) => {
		// Arrange
		const initialScan = { ...SCAN_WITH_POPPY_ROW, checks: [], [ list ]: [ { id: 'pap-discovery' } ] };

		// Act
		await act( async () => {
			renderHook( () => useScannerFlow( {
				isActivated: true,
				initialScan,
				agentDiscoveryConfig: { enabled: true, poppy: { enabled: true } },
			} ) );
		} );

		// Assert
		expect( fetchPoppyStatus ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'checks the status again once Agent discovery is saved back on', async () => {
		// Arrange
		let isDiscoverySaved = true;
		let finishSave;
		undoCheckFix.mockImplementation( async () => {
			isDiscoverySaved = false;
		} );
		applyCheckFix.mockReturnValue( new Promise( ( resolve ) => {
			finishSave = () => {
				isDiscoverySaved = true;
				resolve();
			};
		} ) );
		fetchPoppyStatus.mockImplementation( async () => ( {
			status: isDiscoverySaved ? LIVE_STATUS : OFF_STATUS,
		} ) );
		const { result } = renderHook( () => useScannerFlow( {
			isActivated: true,
			initialScan: SCAN_WITH_POPPY_ROW,
			agentDiscoveryConfig: { enabled: true, poppy: { enabled: true } },
		} ) );
		await act( async () => result.current.setCheckEnabled( { id: 'agent-discovery' }, false ) );
		await act( async () => result.current.setCheckEnabled( { id: 'agent-discovery' }, true ) );
		fetchPoppyStatus.mockClear();

		// Act
		await act( async () => finishSave() );

		// Assert
		expect( fetchPoppyStatus ).toHaveBeenCalledTimes( 1 );
		expect( result.current.poppyFixMessage ).toBe( '' );
	} );

	it.each( [
		[ 'a discovery check save', ( flow ) => flow.setCheckEnabled( { id: 'agent-discovery' }, true ) ],
		[ 'turning Agent access back on', ( flow ) => flow.turnAgentAccessBackOn() ],
	] )( 'reports discovery as saving during %s', async ( name, save ) => {
		// Arrange
		let finishSave;
		const pendingSave = new Promise( ( resolve ) => {
			finishSave = resolve;
		} );
		applyCheckFix.mockReturnValue( pendingSave );
		saveAgentReadySettings.mockReturnValue( pendingSave );
		const { result } = renderFlow();

		// Act
		act( () => {
			save( result.current );
		} );

		// Assert
		expect( result.current.isDiscoverySaving ).toBe( true );

		// Act
		await act( async () => finishSave() );

		// Assert
		expect( result.current.isDiscoverySaving ).toBe( false );
	} );
} );
