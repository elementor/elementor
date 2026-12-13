import { getCurrentUser, isContentOnlyUser } from '@elementor/editor-current-user';
import { getV1CurrentDocument, setDocumentModifiedStatus } from '@elementor/editor-documents';
import { registerDataHook } from '@elementor/editor-v1-adapters';
import {
	__dispatch as dispatch,
	__getState as getState,
	__subscribeWithSelector as subscribeWithSelector,
} from '@elementor/store';

import { UPDATE_CLASS_CAPABILITY_KEY } from './capabilities';
import { saveGlobalClasses } from './save-global-classes';
import { selectIsDirty, slice } from './store';

let pendingSave: Promise< void > | null = null;

// Whether the document had unsaved changes when the classes first became dirty; null while the classes are clean.
let wasDocumentModifiedBeforeClasses: boolean | null = null;

export function syncWithDocumentSave( panelActions?: { open: () => void } ) {
	const unsubscribe = syncDirtyState();

	bindSaveAction( panelActions );
	bindBeforeSaveTemplateAction();

	return unsubscribe;
}

function syncDirtyState() {
	wasDocumentModifiedBeforeClasses = null;

	return subscribeWithSelector( selectIsDirty, () => {
		if ( ! isDirty() ) {
			wasDocumentModifiedBeforeClasses = null;

			return;
		}

		if ( wasDocumentModifiedBeforeClasses === null ) {
			wasDocumentModifiedBeforeClasses = isDocumentModified();
		}

		setDocumentModifiedStatus( true );
	} );
}

function triggerSave( panelActions?: { open: () => void }, context: 'preview' | 'frontend' = 'preview' ) {
	const user = getCurrentUser();
	const canEdit = user?.capabilities.includes( UPDATE_CLASS_CAPABILITY_KEY );

	if ( ! canEdit || isContentOnlyUser() ) {
		return null;
	}

	if ( pendingSave ) {
		return pendingSave;
	}

	const promise = saveGlobalClasses( {
		context,
		onApprove: panelActions?.open,
	} );

	pendingSave = promise;
	promise.finally( () => {
		pendingSave = null;
	} );

	return promise;
}

function bindSaveAction( panelActions?: { open: () => void } ) {
	registerDataHook( 'dependency', 'document/save/save', ( args ) => {
		triggerSave( panelActions, args.status === 'publish' ? 'frontend' : 'preview' );

		return true;
	} );
}

function bindBeforeSaveTemplateAction() {
	window.addEventListener( 'elementor/global-styles/before-save', ( ( event: CustomEvent ) => {
		if ( ! pendingSave && isDirty() ) {
			triggerSave();
		}

		if ( pendingSave ) {
			event.detail.promises.push( pendingSave );
		}
	} ) as EventListener );
}

function isDirty() {
	return selectIsDirty( getState() );
}

// Drops the unsaved classes changes. The classes alone had marked the document as modified, so a document that was
// clean before them goes back to clean; real unsaved document edits stay.
export function discardGlobalClassesChanges() {
	const wasModified = wasDocumentModifiedBeforeClasses;

	dispatch( slice.actions.resetToInitialState( { context: 'frontend' } ) );

	if ( wasModified === false ) {
		setDocumentModifiedStatus( false );
	}
}

function isDocumentModified() {
	return !! getV1CurrentDocument()?.editor?.isChanged;
}
