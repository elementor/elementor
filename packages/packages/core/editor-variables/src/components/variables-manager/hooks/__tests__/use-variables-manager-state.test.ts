import { act, renderHook } from '@testing-library/react';

import { getVariables } from '../../../../hooks/use-prop-variables';
import { applyPlannedVariableChange, resetPendingVariableChanges } from '../../../../mcp/pending-variable-changes';
import { service } from '../../../../service';
import { STORAGE_UPDATED_EVENT } from '../../../../storage';
import { useVariablesManagerState } from '../use-variables-manager-state';

jest.mock( '@elementor/editor-v1-adapters', () => ( {
	...jest.requireActual( '@elementor/editor-v1-adapters' ),
	__privateRunCommandSync: jest.fn(),
} ) );

jest.mock( '../../../../hooks/use-prop-variables', () => ( {
	getVariables: jest.fn(),
} ) );

describe( 'useVariablesManagerState', () => {
	beforeEach( () => {
		jest.clearAllMocks();
		localStorage.clear();
		resetPendingVariableChanges();
	} );

	it( 'becomes dirty when a pending change is applied and saves it', async () => {
		// Arrange.
		const change = { id: 'e-gv-a1b2c3d', type: 'global-color-variable', label: 'fjord-green', value: '#2F6B5E' };
		jest.mocked( getVariables ).mockImplementation( () => service.variables() );
		const saveOperations = jest
			.spyOn( service, 'saveOperations' )
			.mockResolvedValue( { success: true, watermark: 1, operations: 1 } );
		jest.spyOn( service, 'load' ).mockResolvedValue( {} );
		const { result } = renderHook( () => useVariablesManagerState() );

		// Act.
		act( () => applyPlannedVariableChange( { action: 'create', ...change } ) );

		// Assert.
		expect( result.current.isDirty ).toBe( true );

		// Act.
		await act( async () => {
			await result.current.handleSave();
		} );

		// Assert.
		expect( saveOperations ).toHaveBeenCalledWith( [ { type: 'create', variable: change } ] );
		expect( result.current.isDirty ).toBe( false );
	} );

	it( 're-reads variables from storage when STORAGE_UPDATED_EVENT fires', () => {
		const initialVariables = {
			'var-1': { label: 'old', value: '#000', type: 'color' },
		};
		const updatedVariables = {
			'var-1': { label: 'old', value: '#000', type: 'color' },
			'var-2': { label: 'new', value: '#fff', type: 'color' },
		};

		jest.mocked( getVariables ).mockReturnValueOnce( initialVariables ).mockReturnValueOnce( updatedVariables );

		const { result } = renderHook( () => useVariablesManagerState() );

		expect( result.current.variables ).toEqual( initialVariables );

		act( () => {
			window.dispatchEvent( new Event( STORAGE_UPDATED_EVENT ) );
		} );

		expect( result.current.variables ).toEqual( updatedVariables );
	} );

	it( 'does NOT set isDirty when handleOnChange is called with identical data', () => {
		const initialVariables = {
			'var-1': { label: 'Primary', value: '#ff0000', type: 'color' },
		};

		jest.mocked( getVariables ).mockReturnValue( initialVariables );

		const { result } = renderHook( () => useVariablesManagerState() );

		act( () => {
			result.current.handleOnChange( {
				'var-1': { label: 'Primary', value: '#ff0000', type: 'color' },
			} );
		} );

		expect( result.current.isDirty ).toBe( false );
	} );

	it( 'sets isDirty when handleOnChange is called with changed data', () => {
		const initialVariables = {
			'var-1': { label: 'Primary', value: '#ff0000', type: 'color' },
		};

		jest.mocked( getVariables ).mockReturnValue( initialVariables );

		const { result } = renderHook( () => useVariablesManagerState() );

		act( () => {
			result.current.handleOnChange( {
				'var-1': { label: 'Primary', value: '#00ff00', type: 'color' },
			} );
		} );

		expect( result.current.isDirty ).toBe( true );
	} );

	it( 'resets dirty and deleted state on storage update', () => {
		jest.mocked( getVariables )
			.mockReturnValueOnce( { 'var-1': { label: 'a', value: '1', type: 'color' } } )
			.mockReturnValue( { 'var-2': { label: 'b', value: '2', type: 'color' } } );

		const { result } = renderHook( () => useVariablesManagerState() );

		act( () => {
			result.current.handleDeleteVariable( 'var-1' );
		} );

		expect( result.current.isDirty ).toBe( true );
		expect( result.current.deletedVariables ).toEqual( [ 'var-1' ] );

		act( () => {
			window.dispatchEvent( new Event( STORAGE_UPDATED_EVENT ) );
		} );

		expect( result.current.isDirty ).toBe( false );
		expect( result.current.deletedVariables ).toEqual( [] );
	} );
} );
