import { act, renderHook } from '@testing-library/react';

import { fetchPoppyStatus, saveAgentReadySettings } from 'elementor/modules/agents/assets/js/admin/api';
import { useAgentDiscoverySettings } from 'elementor/modules/agents/assets/js/admin/hooks/use-agent-discovery-settings';
import { useAllModulesToggle } from 'elementor/modules/agents/assets/js/admin/hooks/use-all-modules-toggle';

jest.mock( '@wordpress/i18n', () => ( {
	__: ( text ) => text,
} ) );

jest.mock( 'elementor/modules/agents/assets/js/admin/api', () => ( {
	fetchPoppyStatus: jest.fn(),
	saveAgentReadySettings: jest.fn(),
} ) );

const initialState = {
	enabled: false,
	files: [],
	poppy: { enabled: false, status: { state: 'off', reason: null, message: '' } },
};

const renderToggles = ( state = initialState ) => renderHook( () => {
	const settings = useAgentDiscoverySettings( state );
	const allModules = useAllModulesToggle( [ { settingsKey: 'agent_discovery', settings, isToggleable: true } ] );

	return { settings, allModules };
} );

describe( 'useAgentDiscoverySettings', () => {
	beforeEach( () => {
		saveAgentReadySettings.mockResolvedValue();
		fetchPoppyStatus.mockResolvedValue( { status: { state: 'live', reason: null, message: '' }, document: {} } );
	} );

	afterEach( () => {
		jest.clearAllMocks();
	} );

	it.each( [
		[ 'its own toggle', ( current ) => current.settings.toggleEnabled() ],
		[ 'the all modules toggle', ( current ) => current.allModules.toggleAll() ],
	] )( 'shows Poppy on after %s turns discovery on', async ( name, turnOn ) => {
		// Arrange
		const { result } = renderToggles();

		// Act
		await act( () => turnOn( result.current ) );

		// Assert
		expect( result.current.settings.poppy.isEnabled ).toBe( true );
		expect( result.current.settings.poppy.status.state ).toBe( 'live' );
	} );

	it.each( [
		[ 'its own toggle', ( current ) => current.settings.toggleEnabled() ],
		[ 'the all modules toggle', ( current ) => current.allModules.toggleAll() ],
	] )( 'leaves Poppy off when saving from %s fails', async ( name, turnOn ) => {
		// Arrange
		saveAgentReadySettings.mockRejectedValue( new Error( 'Save failed' ) );
		const { result } = renderToggles();

		// Act
		await act( () => turnOn( result.current ) );

		// Assert
		expect( result.current.settings.isEnabled ).toBe( false );
		expect( result.current.settings.poppy.isEnabled ).toBe( false );
		expect( fetchPoppyStatus ).not.toHaveBeenCalled();
	} );

	it( 'offers to turn all off and turns Poppy off when only Poppy is on', async () => {
		// Arrange
		const { result } = renderToggles( { ...initialState, poppy: { ...initialState.poppy, enabled: true } } );
		await act( async () => {} );
		const wasAnyEnabled = result.current.allModules.isAnyEnabled;

		// Act
		await act( () => result.current.allModules.toggleAll() );

		// Assert
		expect( wasAnyEnabled ).toBe( true );
		expect( saveAgentReadySettings ).toHaveBeenCalledWith( { agent_discovery: { enabled: false, poppy_enabled: false } } );
		expect( result.current.settings.poppy.isEnabled ).toBe( false );
		expect( result.current.allModules.isAnyEnabled ).toBe( false );
	} );
} );
