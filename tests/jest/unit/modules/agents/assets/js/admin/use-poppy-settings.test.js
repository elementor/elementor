import { act, renderHook } from '@testing-library/react';

import { fetchPoppyStatus, saveAgentReadySettings } from 'elementor/modules/agents/assets/js/admin/api';
import { usePoppySettings } from 'elementor/modules/agents/assets/js/admin/hooks/use-poppy-settings';

jest.mock( '@wordpress/i18n', () => ( {
	__: ( text ) => text,
} ) );

jest.mock( 'elementor/modules/agents/assets/js/admin/api', () => ( {
	fetchPoppyStatus: jest.fn(),
	saveAgentReadySettings: jest.fn(),
} ) );

const OFF_STATUS = { state: 'off', reason: null, message: '' };
const LIVE_STATUS = { state: 'live', reason: null, message: '' };
const DOCUMENT = { protocol_version: '1.0' };

const initialState = {
	enabled: false,
	status: OFF_STATUS,
	fileUrl: 'https://example.com/.well-known/poppy.json',
};

describe( 'usePoppySettings', () => {
	let dispatchEvent;

	beforeEach( () => {
		dispatchEvent = jest.fn();
		window.elementorCommon = { eventsManager: { dispatchEvent } };
		saveAgentReadySettings.mockResolvedValue();
		fetchPoppyStatus.mockResolvedValue( { status: LIVE_STATUS, document: DOCUMENT } );
	} );

	afterEach( () => {
		delete window.elementorCommon;
		jest.clearAllMocks();
	} );

	it( 'saves only the poppy flag, tracks the toggle and applies the server status', async () => {
		// Arrange
		const { result } = renderHook( () => usePoppySettings( initialState ) );

		// Act
		await act( () => result.current.toggleEnabled() );

		// Assert
		expect( saveAgentReadySettings ).toHaveBeenCalledWith( { agent_discovery: { poppy_enabled: true } } );
		expect( dispatchEvent ).toHaveBeenCalledWith( 'agent_readiness_feature_toggled', expect.objectContaining( {
			feature_name: 'poppy',
			interaction_result: 'feature_enabled',
		} ) );
		expect( result.current.isEnabled ).toBe( true );
		expect( result.current.status ).toEqual( LIVE_STATUS );
	} );

	it( 'rolls the toggle back and exposes the error when saving fails', async () => {
		// Arrange
		saveAgentReadySettings.mockRejectedValue( new Error( 'Save failed' ) );
		const { result } = renderHook( () => usePoppySettings( initialState ) );

		// Act
		await act( () => result.current.toggleEnabled() );

		// Assert
		expect( result.current.isEnabled ).toBe( false );
		expect( result.current.saveError ).toBe( 'Save failed' );
		expect( fetchPoppyStatus ).not.toHaveBeenCalled();
	} );

	it( 'tracks the preview and loads the document when it opens', async () => {
		// Arrange
		const { result } = renderHook( () => usePoppySettings( initialState ) );

		// Act
		await act( async () => result.current.openPreview() );

		// Assert
		expect( dispatchEvent ).toHaveBeenCalledWith( 'agent_readiness_poppy_preview_opened', expect.objectContaining( {
			feature_name: 'poppy',
		} ) );
		expect( result.current.isPreviewOpen ).toBe( true );
		expect( result.current.previewDocument ).toEqual( DOCUMENT );
	} );

	it.each( [
		[ 'on', true ],
		[ 'off', false ],
	] )( 'turns %s and checks the live status when Agent discovery is toggled', async ( name, isDiscoveryEnabled ) => {
		// Arrange
		const { result } = renderHook( () => usePoppySettings( initialState ) );

		// Act
		await act( () => result.current.syncWithDiscovery( isDiscoveryEnabled ) );

		// Assert
		expect( result.current.isEnabled ).toBe( isDiscoveryEnabled );
		expect( result.current.status ).toEqual( LIVE_STATUS );
		expect( saveAgentReadySettings ).not.toHaveBeenCalled();
	} );

	it( 'checks the live status on load when Poppy is already on', async () => {
		// Arrange & Act
		const { result } = renderHook( () => usePoppySettings( { ...initialState, enabled: true } ) );
		await act( async () => {} );

		// Assert
		expect( fetchPoppyStatus ).toHaveBeenCalledTimes( 1 );
		expect( result.current.status ).toEqual( LIVE_STATUS );
	} );

	it( 'reports it is checking until the on-load check returns', async () => {
		// Arrange & Act
		const { result } = renderHook( () => usePoppySettings( { ...initialState, enabled: true } ) );

		// Assert
		expect( result.current.isChecking ).toBe( true );

		// Act
		await act( async () => {} );

		// Assert
		expect( result.current.isChecking ).toBe( false );
	} );

	it( 'shows an unknown status instead of a save error when the check request fails', async () => {
		// Arrange
		fetchPoppyStatus.mockRejectedValue( new Error( 'Network down' ) );

		// Act
		const { result } = renderHook( () => usePoppySettings( { ...initialState, enabled: true } ) );
		await act( async () => {} );

		// Assert
		expect( result.current.status.state ).toBe( 'unknown' );
		expect( result.current.saveError ).toBe( '' );
	} );

	it( 'ignores a status response that arrives after a newer request', async () => {
		// Arrange
		const resolvers = [];
		fetchPoppyStatus.mockImplementation( () => new Promise( ( resolve ) => resolvers.push( resolve ) ) );
		const { result } = renderHook( () => usePoppySettings( initialState ) );
		act( () => {
			result.current.refreshStatus();
			result.current.refreshStatus();
		} );

		// Act
		await act( async () => resolvers[ 1 ]( { status: OFF_STATUS, document: null } ) );
		await act( async () => resolvers[ 0 ]( { status: LIVE_STATUS, document: DOCUMENT } ) );

		// Assert
		expect( result.current.status ).toEqual( OFF_STATUS );
		expect( result.current.previewDocument ).toBeNull();
		expect( result.current.isChecking ).toBe( false );
	} );
} );
