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
	poppy: { enabled: false, status: { state: 'not_applicable', reason: 'discovery_off', message: '' } },
};

const renderToggles = () => renderHook( () => {
	const settings = useAgentDiscoverySettings( initialState );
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
} );
