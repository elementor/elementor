import { act, renderHook } from '@testing-library/react';

import { fetchPoppyStatus, saveAgentReadySettings } from 'elementor/modules/agents/assets/js/admin/api';
import { usePoppyFix } from 'elementor/modules/agents/assets/js/admin/scanner/use-poppy-fix';

jest.mock( '@wordpress/i18n', () => ( {
	__: ( text ) => text,
} ) );

jest.mock( 'elementor/modules/agents/assets/js/admin/api', () => ( {
	fetchPoppyStatus: jest.fn(),
	saveAgentReadySettings: jest.fn(),
} ) );

const LIVE_STATUS = { state: 'live', reason: null, message: '' };
const CHECK_FAILED_MESSAGE = 'Elementor couldn’t check the file right now. Try again in a moment.';
const BLOCKED_STATUS = { state: 'not_applicable', reason: 'oauth_conflict', message: 'OAuth conflict' };

const getProps = ( overrides = {} ) => ( {
	initialEnabled: false,
	isActivated: true,
	hasPoppyRow: false,
	scanRanAt: '2026-12-22T10:00:00Z',
	canRescan: true,
	rescan: jest.fn(),
	...overrides,
} );

describe( 'usePoppyFix', () => {
	let dispatchEvent;

	beforeEach( () => {
		dispatchEvent = jest.fn();
		window.elementorCommon = { eventsManager: { dispatchEvent } };
		saveAgentReadySettings.mockResolvedValue();
		fetchPoppyStatus.mockResolvedValue( { status: LIVE_STATUS, document: {} } );
	} );

	afterEach( () => {
		delete window.elementorCommon;
		jest.clearAllMocks();
	} );

	it( 'saves only the poppy setting, tracks the click and rescans', async () => {
		// Arrange
		const props = getProps();
		const { result } = renderHook( () => usePoppyFix( props ) );

		// Act
		await act( () => result.current.applyPoppyFix() );

		// Assert
		expect( saveAgentReadySettings ).toHaveBeenCalledWith( { agent_discovery: { poppy_enabled: true } } );
		expect( dispatchEvent ).toHaveBeenCalledWith( 'agent_readiness_poppy_fix_clicked', expect.any( Object ) );
		expect( dispatchEvent ).toHaveBeenCalledWith( 'agent_readiness_feature_toggled', expect.objectContaining( {
			feature_name: 'poppy',
			interaction_result: 'feature_enabled',
		} ) );
		expect( props.rescan ).toHaveBeenCalledTimes( 1 );
		expect( result.current.isPoppyEnabled ).toBe( true );
	} );

	it( 'shows the status message and skips the rescan when poppy cannot be published', async () => {
		// Arrange
		fetchPoppyStatus.mockResolvedValue( { status: BLOCKED_STATUS, document: null } );
		const props = getProps();
		const { result } = renderHook( () => usePoppyFix( props ) );

		// Act
		await act( () => result.current.applyPoppyFix() );

		// Assert
		expect( props.rescan ).not.toHaveBeenCalled();
		expect( result.current.poppyFixMessage ).toBe( 'OAuth conflict' );
		expect( result.current.isPoppyBlocked ).toBe( true );
		expect( result.current.isPoppyEnabled ).toBe( true );
	} );

	it( 'does not report a user action for a status that was already blocked on load', async () => {
		// Arrange
		fetchPoppyStatus.mockResolvedValue( { status: BLOCKED_STATUS, document: null } );
		const props = getProps( { initialEnabled: true, hasPoppyRow: true } );
		const { result } = renderHook( () => usePoppyFix( props ) );

		// Act
		await act( async () => {} );

		// Assert
		expect( result.current.poppyFixMessage ).toBe( 'OAuth conflict' );
		expect( result.current.hasPoppyFixAction ).toBe( false );
	} );

	it.each( [ 'applyPoppyFix', 'undoPoppyFix' ] )( 'reports a user action after %s', async ( action ) => {
		// Arrange
		const props = getProps();
		const { result } = renderHook( () => usePoppyFix( props ) );

		// Act
		await act( () => result.current[ action ]() );

		// Assert
		expect( result.current.hasPoppyFixAction ).toBe( true );
	} );

	it( 'keeps the row turned on without rescanning during the cooldown', async () => {
		// Arrange
		const props = getProps( { canRescan: false } );
		const { result } = renderHook( () => usePoppyFix( props ) );

		// Act
		await act( () => result.current.applyPoppyFix() );

		// Assert
		expect( props.rescan ).not.toHaveBeenCalled();
		expect( result.current.isPoppyTurnedOnSinceScan ).toBe( true );
	} );

	it( 'does not turn poppy on when saving fails', async () => {
		// Arrange
		saveAgentReadySettings.mockRejectedValue( new Error( 'Save failed' ) );
		const props = getProps();
		const { result } = renderHook( () => usePoppyFix( props ) );

		// Act
		await act( () => result.current.applyPoppyFix() );

		// Assert
		expect( result.current.isPoppyEnabled ).toBe( false );
		expect( result.current.poppyFixError ).toBe( 'Save failed' );
		expect( props.rescan ).not.toHaveBeenCalled();
		expect( dispatchEvent ).not.toHaveBeenCalledWith( 'agent_readiness_feature_toggled', expect.any( Object ) );
	} );

	it( 'turns poppy back off on undo and tracks it', async () => {
		// Arrange
		const props = getProps( { canRescan: false } );
		const { result } = renderHook( () => usePoppyFix( props ) );
		await act( () => result.current.applyPoppyFix() );

		// Act
		await act( () => result.current.undoPoppyFix() );

		// Assert
		expect( saveAgentReadySettings ).toHaveBeenLastCalledWith( { agent_discovery: { poppy_enabled: false } } );
		expect( dispatchEvent ).toHaveBeenLastCalledWith( 'agent_readiness_feature_toggled', expect.objectContaining( {
			interaction_result: 'feature_disabled',
		} ) );
		expect( result.current.isPoppyEnabled ).toBe( false );
		expect( result.current.isPoppyTurnedOnSinceScan ).toBe( false );
	} );

	it( 'drops Undo once Agent discovery is turned on from elsewhere', async () => {
		// Arrange
		const { result } = renderHook( () => usePoppyFix( getProps( { canRescan: false } ) ) );
		await act( () => result.current.applyPoppyFix() );

		// Act
		act( () => result.current.syncPoppyWithDiscovery( true ) );

		// Assert
		expect( result.current.isPoppyEnabled ).toBe( true );
		expect( result.current.isPoppyTurnedOnSinceScan ).toBe( false );
	} );

	it( 'turns the row off when Agent discovery is turned off from elsewhere', () => {
		// Arrange
		const { result } = renderHook( () => usePoppyFix( getProps( { initialEnabled: true } ) ) );

		// Act
		act( () => result.current.syncPoppyWithDiscovery( false ) );

		// Assert
		expect( result.current.isPoppyEnabled ).toBe( false );
	} );

	it( 'only disables the fix until Agent Ready is activated', () => {
		// Act
		const notActivated = renderHook( () => usePoppyFix( getProps( { isActivated: false } ) ) );
		const activated = renderHook( () => usePoppyFix( getProps() ) );

		// Assert
		expect( notActivated.result.current.poppyFixDisabledReason ).toBe( 'Activate Agent Ready to turn this on.' );
		expect( activated.result.current.poppyFixDisabledReason ).toBeNull();
	} );

	it( 'saves, checks the status and then rescans in that order', async () => {
		// Arrange
		const calls = [];
		saveAgentReadySettings.mockImplementation( async () => calls.push( 'save' ) );
		fetchPoppyStatus.mockImplementation( async () => {
			calls.push( 'status' );

			return { status: LIVE_STATUS, document: {} };
		} );
		const props = getProps( { rescan: jest.fn( () => calls.push( 'rescan' ) ) } );
		const { result } = renderHook( () => usePoppyFix( props ) );

		// Act
		await act( () => result.current.applyPoppyFix() );

		// Assert
		expect( calls ).toEqual( [ 'save', 'status', 'rescan' ] );
	} );

	it( 'still rescans when the status check fails', async () => {
		// Arrange
		fetchPoppyStatus.mockRejectedValue( new Error( 'Offline' ) );
		const props = getProps();
		const { result } = renderHook( () => usePoppyFix( props ) );

		// Act
		await act( () => result.current.applyPoppyFix() );

		// Assert
		expect( props.rescan ).toHaveBeenCalledTimes( 1 );
		expect( result.current.isPoppyEnabled ).toBe( true );
	} );

	it( 'uses the latest cooldown state after the status check instead of the one at click time', async () => {
		// Arrange
		let resolveStatus;
		fetchPoppyStatus.mockReturnValue( new Promise( ( resolve ) => {
			resolveStatus = resolve;
		} ) );
		const rescan = jest.fn();
		const { result, rerender } = renderHook( ( props ) => usePoppyFix( props ), { initialProps: getProps( { rescan } ) } );

		// Act
		let pending;
		act( () => {
			pending = result.current.applyPoppyFix();
		} );
		await act( async () => {
			await Promise.resolve();
		} );
		rerender( getProps( { rescan, canRescan: false } ) );
		await act( async () => {
			resolveStatus( { status: LIVE_STATUS, document: {} } );
			await pending;
		} );

		// Assert
		expect( rescan ).not.toHaveBeenCalled();
	} );

	it( 'does not rescan or update state after unmount', async () => {
		// Arrange
		let resolveStatus;
		fetchPoppyStatus.mockReturnValue( new Promise( ( resolve ) => {
			resolveStatus = resolve;
		} ) );
		const props = getProps();
		const { result, unmount } = renderHook( () => usePoppyFix( props ) );

		// Act
		let pending;
		act( () => {
			pending = result.current.applyPoppyFix();
		} );
		await act( async () => {
			await Promise.resolve();
		} );
		unmount();
		resolveStatus( { status: LIVE_STATUS, document: {} } );
		await pending;

		// Assert
		expect( props.rescan ).not.toHaveBeenCalled();
	} );

	it( 'keeps the blocked reason visible and allows Undo after a blocked status', async () => {
		// Arrange
		fetchPoppyStatus.mockResolvedValue( { status: BLOCKED_STATUS, document: null } );
		const props = getProps();
		const { result } = renderHook( () => usePoppyFix( props ) );
		await act( () => result.current.applyPoppyFix() );

		// Act
		await act( () => result.current.undoPoppyFix() );

		// Assert
		expect( result.current.isPoppyEnabled ).toBe( false );
		expect( result.current.poppyFixMessage ).toBe( '' );
	} );

	it( 'keeps poppy on and reports the error when Undo fails', async () => {
		// Arrange
		const props = getProps( { canRescan: false } );
		const { result } = renderHook( () => usePoppyFix( props ) );
		await act( () => result.current.applyPoppyFix() );
		saveAgentReadySettings.mockRejectedValue( new Error( 'Undo failed' ) );
		dispatchEvent.mockClear();

		// Act
		await act( () => result.current.undoPoppyFix() );

		// Assert
		expect( result.current.isPoppyEnabled ).toBe( true );
		expect( result.current.poppyFixError ).toBe( 'Undo failed' );
		expect( dispatchEvent ).not.toHaveBeenCalled();
	} );

	it( 'loads the status on mount when poppy is on and the row exists', async () => {
		// Arrange
		fetchPoppyStatus.mockResolvedValue( { status: BLOCKED_STATUS, document: null } );

		// Act
		const { result } = renderHook( () => usePoppyFix( getProps( { initialEnabled: true, hasPoppyRow: true } ) ) );
		await act( async () => {
			await Promise.resolve();
		} );

		// Assert
		expect( result.current.poppyFixMessage ).toBe( 'OAuth conflict' );
	} );

	it( 'shows the check failed message on mount without blocking, and clears it on a later successful check', async () => {
		// Arrange
		fetchPoppyStatus.mockRejectedValueOnce( new Error( 'Offline' ) );
		const initialProps = getProps( { initialEnabled: true, hasPoppyRow: true } );
		const { result, rerender } = renderHook( ( props ) => usePoppyFix( props ), { initialProps } );
		await act( async () => {
			await Promise.resolve();
		} );

		// Assert
		expect( result.current.poppyFixMessage ).toBe( CHECK_FAILED_MESSAGE );
		expect( result.current.isPoppyBlocked ).toBe( false );

		// Act
		rerender( { ...initialProps, scanRanAt: '2026-12-22T12:00:00Z' } );
		await act( async () => {
			await Promise.resolve();
		} );

		// Assert
		expect( result.current.poppyFixMessage ).toBe( '' );
	} );

	it( 'shows the check failed message after Fix it but still rescans, and clears it on undo', async () => {
		// Arrange
		fetchPoppyStatus.mockRejectedValue( new Error( 'Offline' ) );
		const props = getProps();
		const { result } = renderHook( () => usePoppyFix( props ) );

		// Act
		await act( () => result.current.applyPoppyFix() );

		// Assert
		expect( result.current.poppyFixMessage ).toBe( CHECK_FAILED_MESSAGE );
		expect( result.current.isPoppyBlocked ).toBe( false );
		expect( result.current.isPoppyAwaitingRescan ).toBe( false );
		expect( props.rescan ).toHaveBeenCalledTimes( 1 );

		// Act
		await act( () => result.current.undoPoppyFix() );

		// Assert
		expect( result.current.poppyFixMessage ).toBe( '' );
	} );

	it( 'is awaiting a rescan after Fix it only while the check is not blocked', async () => {
		// Arrange
		const props = getProps( { canRescan: false } );
		const { result } = renderHook( () => usePoppyFix( props ) );

		// Act
		await act( () => result.current.applyPoppyFix() );

		// Assert
		expect( result.current.isPoppyAwaitingRescan ).toBe( true );
	} );

	it( 'is not awaiting a rescan when the status is blocked', async () => {
		// Arrange
		fetchPoppyStatus.mockResolvedValue( { status: BLOCKED_STATUS, document: null } );
		const { result } = renderHook( () => usePoppyFix( getProps() ) );

		// Act
		await act( () => result.current.applyPoppyFix() );

		// Assert
		expect( result.current.isPoppyAwaitingRescan ).toBe( false );
	} );

	it( 'hides the check failed message when Poppy is turned off with Agent discovery', async () => {
		// Arrange
		fetchPoppyStatus.mockRejectedValue( new Error( 'Offline' ) );
		const props = getProps( { initialEnabled: true, hasPoppyRow: true } );
		const { result } = renderHook( () => usePoppyFix( props ) );
		await act( async () => {
			await Promise.resolve();
		} );

		// Act
		act( () => result.current.syncPoppyWithDiscovery( false ) );

		// Assert
		expect( result.current.poppyFixMessage ).toBe( '' );
	} );

	it( 'fetches the status only once after Fix it when the poppy row is shown', async () => {
		// Arrange
		const props = getProps( { hasPoppyRow: true } );
		const { result } = renderHook( () => usePoppyFix( props ) );

		// Act
		await act( () => result.current.applyPoppyFix() );
		await act( async () => {
			await Promise.resolve();
		} );

		// Assert
		expect( fetchPoppyStatus ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'fetches the status again when a later scan finishes after Fix it', async () => {
		// Arrange
		const initialProps = getProps( { hasPoppyRow: true } );
		const { result, rerender } = renderHook( ( props ) => usePoppyFix( props ), { initialProps } );
		await act( () => result.current.applyPoppyFix() );

		// Act
		rerender( { ...initialProps, scanRanAt: '2026-12-22T12:00:00Z' } );
		await act( async () => {
			await Promise.resolve();
		} );

		// Assert
		expect( fetchPoppyStatus ).toHaveBeenCalledTimes( 2 );
	} );

	it( 'fetches the status on a later scan when the poppy row was not shown during Fix it', async () => {
		// Arrange
		const initialProps = getProps( { hasPoppyRow: false } );
		const { result, rerender } = renderHook( ( props ) => usePoppyFix( props ), { initialProps } );
		await act( () => result.current.applyPoppyFix() );

		// Act
		rerender( { ...initialProps, hasPoppyRow: true, scanRanAt: '2026-12-22T12:00:00Z' } );
		await act( async () => {
			await Promise.resolve();
		} );

		// Assert
		expect( fetchPoppyStatus ).toHaveBeenCalledTimes( 2 );
	} );

	it( 'ignores a late status fetch from the effect that resolves after Undo', async () => {
		// Arrange
		let resolveStatus;
		fetchPoppyStatus.mockReturnValue( new Promise( ( resolve ) => {
			resolveStatus = resolve;
		} ) );
		const props = getProps( { initialEnabled: true, hasPoppyRow: true } );
		const { result } = renderHook( () => usePoppyFix( props ) );
		await act( () => result.current.undoPoppyFix() );

		// Act
		await act( async () => {
			resolveStatus( { status: BLOCKED_STATUS, document: null } );
			await Promise.resolve();
		} );

		// Assert
		expect( fetchPoppyStatus ).toHaveBeenCalledTimes( 1 );
		expect( result.current.isPoppyEnabled ).toBe( false );
		expect( result.current.poppyFixMessage ).toBe( '' );
		expect( result.current.isPoppyBlocked ).toBe( false );
	} );

	it( 'fetches the status once per Fix it when Fix it is clicked again after Undo', async () => {
		// Arrange
		const props = getProps( { hasPoppyRow: true } );
		const { result } = renderHook( () => usePoppyFix( props ) );
		await act( () => result.current.applyPoppyFix() );
		await act( () => result.current.undoPoppyFix() );
		fetchPoppyStatus.mockResolvedValue( { status: BLOCKED_STATUS, document: null } );

		// Act
		await act( () => result.current.applyPoppyFix() );
		await act( async () => {
			await Promise.resolve();
		} );

		// Assert
		expect( fetchPoppyStatus ).toHaveBeenCalledTimes( 2 );
		expect( result.current.poppyFixMessage ).toBe( 'OAuth conflict' );
		expect( result.current.isPoppyBlocked ).toBe( true );
	} );

	it( 'stays off and skips the rescan when Agent discovery is turned off during the status check', async () => {
		// Arrange
		let resolveStatus;
		fetchPoppyStatus.mockReturnValue( new Promise( ( resolve ) => {
			resolveStatus = resolve;
		} ) );
		const props = getProps( { hasPoppyRow: true } );
		const { result } = renderHook( () => usePoppyFix( props ) );
		let pending;
		await act( async () => {
			pending = result.current.applyPoppyFix();
		} );

		// Act
		act( () => result.current.syncPoppyWithDiscovery( false ) );
		await act( async () => {
			resolveStatus( { status: LIVE_STATUS, document: {} } );
			await pending;
		} );

		// Assert
		expect( result.current.isPoppyEnabled ).toBe( false );
		expect( result.current.isPoppyTurnedOnSinceScan ).toBe( false );
		expect( result.current.isPoppyFixSaving ).toBe( false );
		expect( props.rescan ).not.toHaveBeenCalled();
		expect( fetchPoppyStatus ).toHaveBeenCalledTimes( 1 );
	} );
} );
