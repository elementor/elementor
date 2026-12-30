import { __privateRunCommandSync as runCommandSync, registerDataHook } from '@elementor/editor-v1-adapters';

import { type BatchOperation } from '../api';
import { service } from '../service';
import { applyManualOperations, getOperationVariableId } from '../utils/apply-manual-operations';

export type PlannedVariableChange = {
	action: 'create' | 'update' | 'delete';
	id: string;
	type?: string;
	label?: string;
	value?: string;
};

export type AbilityOperation = PlannedVariableChange;

let pendingChanges: PlannedVariableChange[] = [];
let pendingSave: Promise< unknown > | null = null;

export const getPendingAbilityOperations = (): AbilityOperation[] =>
	pendingChanges.map( ( change ) => ( { ...change } ) );

export const hasPendingVariableChanges = () => pendingChanges.length > 0;

export const applyPlannedVariableChange = ( change: PlannedVariableChange ) => {
	const existing = service.variables()[ change.id ];

	pendingChanges.push( change );

	if ( change.action === 'delete' ) {
		if ( existing ) {
			service.applyLocalChange( change.id, { ...existing, deleted: true }, false );
		}
	} else {
		service.applyLocalChange(
			change.id,
			{
				...existing,
				type: change.type ?? existing?.type ?? '',
				label: change.label ?? existing?.label ?? '',
				value: change.value ?? existing?.value ?? '',
			},
			change.action === 'create'
		);
	}

	runCommandSync( 'document/save/set-is-modified', { status: true }, { internal: true } );
};

export const savePendingVariableChanges = ( additionalOperations: BatchOperation[] = [] ): Promise< unknown > => {
	if ( pendingSave ) {
		return additionalOperations.length
			? pendingSave.then( () => savePendingVariableChanges( additionalOperations ) )
			: pendingSave;
	}

	if ( ! pendingChanges.length && ! additionalOperations.length ) {
		return Promise.resolve();
	}

	const changes = pendingChanges;
	pendingChanges = [];

	const queuedOperations = changes.map( toBatchOperation );
	const operations = applyManualOperations( queuedOperations, additionalOperations );

	pendingSave = service
		.saveOperations( operations )
		.then( ( result ) => {
			discardUnsentCreations( queuedOperations, operations );
			return result;
		} )
		.catch( ( error: unknown ) => {
			pendingChanges = [ ...changes, ...pendingChanges ];
			throw error;
		} )
		.finally( () => {
			pendingSave = null;
		} );

	return pendingSave;
};

export const syncPendingVariableChangesWithDocumentSave = () => {
	registerDataHook( 'dependency', 'document/save/save', () => {
		savePendingVariableChanges().catch( () => {} );

		return true;
	} );
};

export const resetPendingVariableChanges = () => {
	pendingChanges = [];
	pendingSave = null;
};

function discardUnsentCreations( queued: BatchOperation[], sent: BatchOperation[] ) {
	const sentIds = new Set( sent.map( getOperationVariableId ) );

	queued
		.filter( ( operation ) => operation.type === 'create' )
		.map( getOperationVariableId )
		.forEach( ( id ) => {
			if ( id && ! sentIds.has( id ) ) {
				service.applyLocalChange( id, { ...service.variables()[ id ], deleted: true }, false );
			}
		} );
}

function toBatchOperation( { action, id, type, label, value }: PlannedVariableChange ): BatchOperation {
	switch ( action ) {
		case 'create':
			return { type: 'create', variable: { id, type, label, value } };
		case 'update':
			return { type: 'update', id, variable: { label, value } };
		case 'delete':
			return { type: 'delete', id };
	}
}
