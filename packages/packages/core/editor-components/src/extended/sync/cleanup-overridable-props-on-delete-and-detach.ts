import { useEffect } from 'react';
import { doAfterRender } from '@elementor/editor-canvas';
import { getAllDescendants, type V1Element } from '@elementor/editor-elements';
import { type HookOptions, registerDataHook } from '@elementor/editor-v1-adapters';

import { componentsSelectors } from '../../store/selectors';
import { type OverridableProp } from '../../types';
import { createComponentOverridableProp } from '../store/actions/create-component-overridable-prop';
import { deleteComponentOverridableProp } from '../store/actions/delete-component-overridable-prop';

type DeleteCommandArgs = {
	container?: V1Element;
	containers?: V1Element[];
};

type UndoRedoCommandResults = {
	originHistoryItemId: number | null;
};

type DeleteActionEntry = {
	props: OverridableProp[];
	elementIds: string[];
};

const deleteActionEntries = new Map< number, DeleteActionEntry >();

// Inside component edit mode, when an inner element is deleted, we should cleanup the overridable props related to it.
// Then, we should restore them on delete undo, and re-delete them on delete redo.
// Same logic applies to detach of inner component instance -
// cleanup exposed further props on the inner instance, restore them on detach undo, and re-delete them on detach redo.
export function CleanupOverridablePropsOnDeleteAndDetach() {
	useEffect( () => {
		// Cleanup overridable props on delete, restore on undo, re-delete on redo.
		registerCleanupOverridablePropsOnDelete();
		registerRestoreOverridablePropsOnUndo();
		registerCleanupOverridablePropsOnRedo();

		// Cleanup overridable props on detach of inner instance, restore on undo, re-delete on redo.
		const removeDetachEventHandlers = registerDetachEventHandlers();

		// Clear delete action entries on document switch - undo/redo are supported only while we're editing the same component.
		registerClearDeleteEntriesOnDocumentSwitch();

		return () => {
			removeDetachEventHandlers();
		};
	}, [] );

	return null;
}

function cleanupOverridableProps( deletedElementIds: string[], actionId?: number ): void {
	const currentComponentId = componentsSelectors.getCurrentComponentId();

	if ( ! currentComponentId ) {
		return;
	}

	const overridableProps = componentsSelectors.getOverridableProps( currentComponentId );

	if ( ! overridableProps || Object.keys( overridableProps.props ).length === 0 ) {
		return;
	}

	const propsToDelete = Object.values( overridableProps.props ).filter( ( prop ) =>
		deletedElementIds.includes( prop.elementId )
	);

	if ( propsToDelete.length === 0 ) {
		return;
	}

	if ( actionId !== undefined ) {
		deleteActionEntries.set( actionId, {
			props: propsToDelete,
			elementIds: deletedElementIds,
		} as DeleteActionEntry );
	}

	const propKeysToDelete = propsToDelete.map( ( prop ) => prop.overrideKey );

	deleteComponentOverridableProp( {
		componentId: currentComponentId,
		propKey: propKeysToDelete,
		executedBy: 'system',
		revertElementOverridable: false,
	} );
}

function undoCleanupOverridableProps( actionId: number ) {
	const currentComponentId = componentsSelectors.getCurrentComponentId();
	if ( ! currentComponentId ) {
		return;
	}

	const entry = deleteActionEntries.get( actionId );
	if ( ! entry ) {
		return;
	}

	const restoreProps = () => {
		for ( const prop of entry.props ) {
			createComponentOverridableProp( {
				componentId: currentComponentId,
				...prop,
				executedBy: 'system',
			} );
		}
	};

	doAfterRender( entry.elementIds, restoreProps );
}

function redoCleanupOverridableProps( actionId: number ) {
	const currentComponentId = componentsSelectors.getCurrentComponentId();
	if ( ! currentComponentId ) {
		return;
	}

	const entry = deleteActionEntries.get( actionId );
	if ( ! entry ) {
		return;
	}

	const propKeysToDelete = entry.props.map( ( prop ) => prop.overrideKey );
	deleteComponentOverridableProp( {
		componentId: currentComponentId,
		propKey: propKeysToDelete,
		executedBy: 'system',
		revertElementOverridable: false,
	} );
}

function registerCleanupOverridablePropsOnDelete() {
	// This hook is not a real dependency - it doesn't block the execution of the command in any case, only perform side effect.
	// We use `dependency` and not `after` hook because the `after` hook doesn't include the children of a deleted container
	// in the callback parameters (as they already were deleted).
	registerDataHook( 'dependency', 'document/elements/delete', ( args: DeleteCommandArgs, options?: HookOptions ) => {
		if ( isPartOfMoveCommand( options ) ) {
			return true;
		}

		const containers = args.containers ?? ( args.container ? [ args.container ] : [] );

		if ( containers.length === 0 ) {
			return true;
		}

		const deletedElementIds = collectDeletedElementIds( containers );

		if ( deletedElementIds.length === 0 ) {
			return true;
		}

		cleanupOverridableProps( deletedElementIds, options?.currentHistoryItemId );

		return true;
	} );
}

function registerClearDeleteEntriesOnDocumentSwitch() {
	registerDataHook( 'after', 'editor/documents/attach-preview', () => {
		deleteActionEntries.clear();
	} );
}

function registerRestoreOverridablePropsOnUndo() {
	registerDataHook( 'after', 'document/history/undo', async ( _, results?: UndoRedoCommandResults ) => {
		if ( ! results?.originHistoryItemId ) {
			return;
		}

		undoCleanupOverridableProps( results.originHistoryItemId );
	} );
}

function registerCleanupOverridablePropsOnRedo() {
	registerDataHook( 'after', 'document/history/redo', ( _, results?: UndoRedoCommandResults ) => {
		if ( ! results?.originHistoryItemId ) {
			return;
		}

		redoCleanupOverridableProps( results.originHistoryItemId );
	} );
}

type DetachEventData = {
	detachedInstanceId: string;
	detachActionId: number;
};

type UndoDetachEventData = {
	restoredInstanceId: string;
	detachActionId: number;
};

type RedoDetachEventData = DetachEventData;

type RemoveDetachEventHandlers = () => void;

const DETACH_EVENT = 'elementor/components/detach-instance';
const DETACH_UNDO_EVENT = 'elementor/components/undo-detach-instance';
const DETACH_REDO_EVENT = 'elementor/components/redo-detach-instance';

function registerDetachEventHandlers(): RemoveDetachEventHandlers {
	const onDetach = ( event: Event ) => {
		const { detachedInstanceId, detachActionId } = ( event as CustomEvent< DetachEventData > ).detail;
		cleanupOverridableProps( [ detachedInstanceId ], detachActionId );
	};

	const onDetachUndo = ( event: Event ) => {
		const { detachActionId } = ( event as CustomEvent< UndoDetachEventData > ).detail;
		undoCleanupOverridableProps( detachActionId );
	};

	const onDetachRedo = ( event: Event ) => {
		const { detachActionId } = ( event as CustomEvent< RedoDetachEventData > ).detail;
		redoCleanupOverridableProps( detachActionId );
	};

	window.addEventListener( DETACH_EVENT, onDetach );
	window.addEventListener( DETACH_UNDO_EVENT, onDetachUndo );
	window.addEventListener( DETACH_REDO_EVENT, onDetachRedo );

	return () => {
		window.removeEventListener( DETACH_EVENT, onDetach );
		window.removeEventListener( DETACH_UNDO_EVENT, onDetachUndo );
		window.removeEventListener( DETACH_REDO_EVENT, onDetachRedo );
	};
}

function collectDeletedElementIds( containers: V1Element[] ): string[] {
	const elementIds = containers
		.filter( Boolean )
		.flatMap( ( container ) => [ container, ...getAllDescendants( container ) ] )
		.map( ( element ) => element.model?.get?.( 'id' ) ?? element.id )
		.filter( ( id ): id is string => Boolean( id ) );

	return elementIds;
}

function isPartOfMoveCommand( options?: HookOptions ): boolean {
	// Skip cleanup if this delete is part of a move command
	// Move = delete + create, and we don't want to delete the overridable prop in this case.
	// See assets/dev/js/editor/document/elements/commands/move.js
	const isMoveCommandInTrace =
		options?.commandsCurrentTrace?.includes( 'document/elements/move' ) ||
		options?.commandsCurrentTrace?.includes( 'document/repeater/move' );

	return Boolean( isMoveCommandInTrace );
}
