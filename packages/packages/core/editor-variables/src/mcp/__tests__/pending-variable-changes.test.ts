import { __privateRunCommandSync as runCommandSync, registerDataHook } from '@elementor/editor-v1-adapters';

import { service } from '../../service';
import {
	applyPlannedVariableChange,
	getPendingAbilityOperations,
	resetPendingVariableChanges,
	savePendingVariableChanges,
	syncPendingVariableChangesWithDocumentSave,
} from '../pending-variable-changes';

jest.mock( '@elementor/editor-v1-adapters', () => ( {
	__privateRunCommandSync: jest.fn(),
	registerDataHook: jest.fn(),
} ) );

jest.mock( '../../service', () => ( {
	service: {
		variables: jest.fn( () => ( {} ) ),
		applyLocalChange: jest.fn(),
		saveOperations: jest.fn(),
	},
} ) );

describe( 'pending-variable-changes', () => {
	beforeEach( () => {
		jest.clearAllMocks();
		resetPendingVariableChanges();
		jest.mocked( service.saveOperations ).mockResolvedValue( {
			success: true,
			watermark: 1,
			operations: 1,
		} as never );
	} );

	it( 'marks the document as modified when a change is applied', () => {
		// Act.
		applyPlannedVariableChange( {
			action: 'create',
			id: 'e-gv-a1b2c3d',
			type: 'global-color-variable',
			label: 'brand',
			value: '#000',
		} );

		// Assert.
		expect( runCommandSync ).toHaveBeenCalledWith(
			'document/save/set-is-modified',
			{ status: true },
			{ internal: true }
		);
	} );

	it( 'saves all pending changes in one batch, keeping the planned ids', async () => {
		// Arrange.
		applyPlannedVariableChange( {
			action: 'create',
			id: 'e-gv-a1b2c3d',
			type: 'global-color-variable',
			label: 'brand',
			value: '#000',
		} );
		applyPlannedVariableChange( { action: 'update', id: 'e-gv-a1b2c3d', label: 'brand', value: '#fff' } );
		applyPlannedVariableChange( { action: 'delete', id: 'e-gv-old' } );

		// Act.
		await savePendingVariableChanges();

		// Assert.
		expect( service.saveOperations ).toHaveBeenCalledWith( [
			{
				type: 'create',
				variable: { id: 'e-gv-a1b2c3d', type: 'global-color-variable', label: 'brand', value: '#000' },
			},
			{ type: 'update', id: 'e-gv-a1b2c3d', variable: { label: 'brand', value: '#fff' } },
			{ type: 'delete', id: 'e-gv-old' },
		] );
		expect( getPendingAbilityOperations() ).toHaveLength( 0 );
	} );

	it( 'saves additional operations after the pending changes in the same batch', async () => {
		// Arrange.
		applyPlannedVariableChange( { action: 'delete', id: 'e-gv-old' } );

		// Act.
		await savePendingVariableChanges( [ { type: 'delete', id: 'e-gv-manual' } ] );

		// Assert.
		expect( service.saveOperations ).toHaveBeenCalledTimes( 1 );
		expect( service.saveOperations ).toHaveBeenCalledWith( [
			{ type: 'delete', id: 'e-gv-old' },
			{ type: 'delete', id: 'e-gv-manual' },
		] );
	} );

	it( 'saves additional operations after a save that is already in progress', async () => {
		// Arrange.
		applyPlannedVariableChange( { action: 'delete', id: 'e-gv-old' } );
		const saveInProgress = savePendingVariableChanges();

		// Act.
		await savePendingVariableChanges( [ { type: 'delete', id: 'e-gv-manual' } ] );
		await saveInProgress;

		// Assert.
		expect( service.saveOperations ).toHaveBeenCalledTimes( 2 );
		expect( service.saveOperations ).toHaveBeenLastCalledWith( [ { type: 'delete', id: 'e-gv-manual' } ] );
	} );

	it( 'keeps the changes queued when the save fails', async () => {
		// Arrange.
		jest.mocked( service.saveOperations ).mockRejectedValueOnce( new Error( 'conflict' ) );
		applyPlannedVariableChange( { action: 'delete', id: 'e-gv-old' } );

		// Act & Assert.
		await expect( savePendingVariableChanges() ).rejects.toThrow( 'conflict' );
		expect( getPendingAbilityOperations() ).toEqual( [ { action: 'delete', id: 'e-gv-old' } ] );
	} );

	it( 'applies a manual rename to the queued creation after the server rejected it', async () => {
		// Arrange.
		const variable = { id: 'e-gv-a1b2c3d', type: 'global-color-variable', label: 'primary', value: '#000' };
		const rename = { type: 'update' as const, id: variable.id, variable: { label: 'brand' } };
		jest.mocked( service.saveOperations ).mockRejectedValueOnce( new Error( 'duplicated_label' ) );
		applyPlannedVariableChange( { action: 'create', ...variable } );
		await expect( savePendingVariableChanges() ).rejects.toThrow( 'duplicated_label' );

		// Act.
		await savePendingVariableChanges( [ rename ] );

		// Assert.
		expect( service.saveOperations ).toHaveBeenLastCalledWith( [
			{ type: 'create', variable: { ...variable, label: 'brand' } },
			rename,
		] );
		expect( getPendingAbilityOperations() ).toHaveLength( 0 );
	} );

	it( 'drops a queued creation that was deleted manually', async () => {
		// Arrange.
		applyPlannedVariableChange( { action: 'create', id: 'e-gv-a1b2c3d', label: 'primary' } );

		// Act.
		await savePendingVariableChanges( [ { type: 'delete', id: 'e-gv-a1b2c3d' } ] );

		// Assert.
		expect( service.saveOperations ).toHaveBeenCalledWith( [] );
		expect( service.applyLocalChange ).toHaveBeenLastCalledWith( 'e-gv-a1b2c3d', { deleted: true }, false );
	} );

	it( 'replaces a queued update with a manual deletion', async () => {
		// Arrange.
		applyPlannedVariableChange( { action: 'update', id: 'e-gv-old', label: 'primary' } );

		// Act.
		await savePendingVariableChanges( [ { type: 'delete', id: 'e-gv-old' } ] );

		// Assert.
		expect( service.saveOperations ).toHaveBeenCalledWith( [ { type: 'delete', id: 'e-gv-old' } ] );
	} );

	it( 'keeps a manual deletion ahead of a queued creation that reuses the freed label', async () => {
		// Arrange.
		applyPlannedVariableChange( { action: 'update', id: 'e-gv-old', label: 'legacy' } );
		applyPlannedVariableChange( { action: 'create', id: 'e-gv-new', label: 'primary' } );

		// Act.
		await savePendingVariableChanges( [ { type: 'delete', id: 'e-gv-old' } ] );

		// Assert.
		expect( service.saveOperations ).toHaveBeenCalledWith( [
			{ type: 'delete', id: 'e-gv-old' },
			{ type: 'create', variable: { id: 'e-gv-new', label: 'primary' } },
		] );
	} );

	it( 'does not call the server when nothing is pending', async () => {
		// Act.
		await savePendingVariableChanges();

		// Assert.
		expect( service.saveOperations ).not.toHaveBeenCalled();
	} );

	it( 'saves pending changes when the document is saved', () => {
		// Arrange.
		syncPendingVariableChangesWithDocumentSave();
		const [ type, command, callback ] = jest.mocked( registerDataHook ).mock.calls[ 0 ];
		applyPlannedVariableChange( { action: 'delete', id: 'e-gv-old' } );

		// Act.
		const result = ( callback as unknown as () => boolean )();

		// Assert.
		expect( type ).toBe( 'dependency' );
		expect( command ).toBe( 'document/save/save' );
		expect( result ).toBe( true );
		expect( service.saveOperations ).toHaveBeenCalledTimes( 1 );
	} );
} );
