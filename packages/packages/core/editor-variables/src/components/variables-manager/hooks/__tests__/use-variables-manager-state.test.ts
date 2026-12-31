import { act, renderHook } from '@testing-library/react';

import { apiClient } from '../../../../api';
import { getVariables } from '../../../../hooks/use-prop-variables';
import { applyPlannedVariableChange, resetPendingVariableChanges } from '../../../../mcp/pending-variable-changes';
import { colorVariablePropTypeUtil } from '../../../../prop-types/color-variable-prop-type';
import { fontVariablePropTypeUtil } from '../../../../prop-types/font-variable-prop-type';
import { sizeVariablePropTypeUtil } from '../../../../prop-types/size-variable-prop-type';
import { registerVariableTypes } from '../../../../register-variable-types';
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

	it( 'keeps unsaved manual changes when the storage updates, unless the same variable changed in storage', () => {
		// Arrange.
		const type = 'global-color-variable';
		const stored = {
			edited: { label: 'edited', value: '#000', type },
			deleted: { label: 'deleted', value: '#000', type },
			conflict: { label: 'conflict', value: '#000', type },
		};
		const updatedStored = {
			...stored,
			conflict: { label: 'conflict', value: '#222', type },
			added: { label: 'added', value: '#333', type },
		};
		jest.mocked( getVariables ).mockReturnValueOnce( stored ).mockReturnValue( updatedStored );
		const { result } = renderHook( () => useVariablesManagerState() );
		let createdId = '';

		act( () => {
			createdId = result.current.createVariable( type, 'created', '#fff' );
		} );
		act( () => {
			result.current.handleOnChange( {
				edited: { label: 'edited', value: '#111', type },
				conflict: { label: 'conflict', value: '#111', type },
			} );
		} );
		act( () => result.current.handleDeleteVariable( 'deleted' ) );

		// Act.
		act( () => {
			window.dispatchEvent( new Event( STORAGE_UPDATED_EVENT ) );
			window.dispatchEvent( new Event( STORAGE_UPDATED_EVENT ) );
		} );

		// Assert.
		expect( Object.keys( result.current.variables ).sort() ).toEqual(
			[ 'added', 'conflict', 'edited', createdId ].sort()
		);
		expect( result.current.variables.edited.value ).toBe( '#111' );
		expect( result.current.variables.conflict.value ).toBe( '#222' );
		expect( result.current.deletedVariables ).toEqual( [ 'deleted' ] );
		expect( result.current.isDirty ).toBe( true );
	} );

	it( 'keeps a manual change when the storage updates before the next render', () => {
		// Arrange.
		const type = 'global-color-variable';
		const stored = { edited: { label: 'edited', value: '#000', type } };
		const added = { label: 'added', value: '#333', type };
		jest.mocked( getVariables )
			.mockReturnValueOnce( stored )
			.mockReturnValue( { ...stored, added } );
		const { result } = renderHook( () => useVariablesManagerState() );

		// Act.
		act( () => {
			result.current.handleOnChange( { edited: { label: 'edited', value: '#111', type } } );
			window.dispatchEvent( new Event( STORAGE_UPDATED_EVENT ) );
		} );

		// Assert.
		expect( result.current.variables.edited.value ).toBe( '#111' );
		expect( result.current.variables.added ).toEqual( added );
		expect( result.current.isDirty ).toBe( true );
	} );

	it( 'does not bring back a deleted variable while the saved variables are loading', async () => {
		// Arrange.
		const removed = { label: 'removed', value: '#000', type: 'global-color-variable' };
		jest.restoreAllMocks();
		service.applyLocalChange( 'e-gv-removed', removed, true );
		jest.mocked( getVariables ).mockImplementation( () =>
			Object.fromEntries( Object.entries( service.variables() ).filter( ( [ , { deleted } ] ) => ! deleted ) )
		);
		jest.spyOn( apiClient, 'batch' ).mockResolvedValue( {
			data: {
				success: true,
				data: { results: [ { type: 'delete', id: 'e-gv-removed', deleted: true } ], watermark: 0 },
			},
		} as never );
		const load = jest.spyOn( service, 'load' ).mockReturnValue( new Promise( () => {} ) );
		const { result } = renderHook( () => useVariablesManagerState() );
		act( () => result.current.handleDeleteVariable( 'e-gv-removed' ) );

		// Act.
		await act( async () => {
			void result.current.handleSave();
		} );

		// Assert.
		expect( load ).toHaveBeenCalled();
		expect( result.current.variables ).toEqual( {} );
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

	describe( 'type filter', () => {
		const variables = {
			'color-1': { label: 'brand-color', value: '#ff0000', type: colorVariablePropTypeUtil.key },
			'font-1': { label: 'brand-font', value: 'Roboto', type: fontVariablePropTypeUtil.key },
			'font-2': { label: 'body-font', value: 'Arial', type: fontVariablePropTypeUtil.key },
			'size-1': { label: 'brand-gap', value: '10px', type: sizeVariablePropTypeUtil.key },
		};

		beforeAll( () => {
			registerVariableTypes();
		} );

		beforeEach( () => {
			jest.mocked( getVariables ).mockReturnValue( variables );
		} );

		it( 'should show variables of any selected type that also match the search', () => {
			// Arrange
			const { result } = renderHook( () => useVariablesManagerState() );

			// Act
			act( () => {
				result.current.setSelectedTypes( [ 'color', 'font' ] );
			} );

			// Assert
			expect( Object.keys( result.current.variables ) ).toEqual( [ 'color-1', 'font-1', 'font-2' ] );

			// Act
			act( () => {
				result.current.handleSearch( 'brand' );
			} );

			// Assert
			expect( Object.keys( result.current.variables ) ).toEqual( [ 'color-1', 'font-1' ] );
		} );

		it( 'should keep exposing all non-deleted variables while filtered', () => {
			// Arrange
			const { result } = renderHook( () => useVariablesManagerState() );

			// Act
			act( () => {
				result.current.setSelectedTypes( [ 'font' ] );
				result.current.handleDeleteVariable( 'font-2' );
			} );

			// Assert
			expect( Object.keys( result.current.variables ) ).toEqual( [ 'font-1' ] );
			expect( Object.keys( result.current.allVariables ) ).toEqual( [ 'color-1', 'font-1', 'size-1' ] );
		} );

		it( 'should add the type of a created variable to an active filter', () => {
			// Arrange
			const { result } = renderHook( () => useVariablesManagerState() );
			let newId = '';

			// Act
			act( () => {
				result.current.setSelectedTypes( [ 'font' ] );
			} );
			act( () => {
				newId = result.current.createVariable( colorVariablePropTypeUtil.key, 'color-1', '#ffffff' );
			} );

			// Assert
			expect( result.current.selectedTypes ).toEqual( [ 'font', 'color' ] );
			expect( result.current.variables ).toHaveProperty( newId );
		} );

		it( 'should not activate a filter when creating a variable while unfiltered', () => {
			// Arrange
			const { result } = renderHook( () => useVariablesManagerState() );

			// Act
			act( () => {
				result.current.createVariable( colorVariablePropTypeUtil.key, 'color-1', '#ffffff' );
			} );

			// Assert
			expect( result.current.selectedTypes ).toEqual( [] );
		} );

		it( 'should reveal a variable hidden by the active filter', () => {
			// Arrange
			const { result } = renderHook( () => useVariablesManagerState() );

			// Act
			act( () => {
				result.current.setSelectedTypes( [ 'font' ] );
			} );
			act( () => {
				result.current.revealVariable( 'size-1' );
			} );

			// Assert
			expect( result.current.variables ).toHaveProperty( 'size-1' );
		} );
	} );
} );
