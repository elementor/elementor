import { getV1CurrentDocument, getV1DocumentsManager, reloadCurrentDocument } from '@elementor/editor-documents';
import { setElementsPanelRestoreTab } from '@elementor/editor-elements-panel';
import { isEditorExperienceEnabled } from '@elementor/editor-sidebar';
import { __privateRunCommand as runCommand, changeEditMode, getCurrentEditMode } from '@elementor/editor-v1-adapters';

import { endSession, hasActiveSession, readCurrentDocumentId, selectElement } from './design-system-session';

const DESIGN_SYSTEM_EDIT_MODE = 'design-system';
const KIT_DOCUMENT_TYPE = 'kit';

export async function leaveDesignSystem( { restoreContext }: { restoreContext: boolean } ) {
	const session = endSession();

	if ( ! session ) {
		return;
	}

	const isSidebar = isEditorExperienceEnabled();

	// Must run synchronously: the atomic panel can mount as soon as the store closes, before the reload resolves.
	if ( restoreContext && isSidebar && session.context.kind === 'other' && ! session.skipElementsPanelRestore ) {
		setElementsPanelRestoreTab( session.context.elementsTab );
	}

	// Leaving can also be a side effect of another mode change (e.g. Ctrl+P preview); never cancel that one.
	if ( getCurrentEditMode() === DESIGN_SYSTEM_EDIT_MODE ) {
		changeEditMode( 'edit' );
	}

	if ( ! isSidebar || ( session.globalsChanged && ! hasLeftDocument( session.documentId, restoreContext ) ) ) {
		await reloadCurrentDocument();
	}

	if ( restoreContext && session.context.kind === 'editor' ) {
		selectElement( session.context.elementId );
	}
}

// An external exit caused by a document switch must not reload: that would start a second switch next to the running
// one, and the incoming document loads with fresh globals anyway. No current document means a switch is in flight.
function hasLeftDocument( sessionDocumentId: number | null, restoreContext: boolean ) {
	return ! restoreContext && sessionDocumentId !== null && readCurrentDocumentId() !== sessionDocumentId;
}

// For rail destinations: the document must be reloaded (when globals changed) before the chosen destination opens,
// otherwise the reload's own panel route resets it to the Add panel. A failed reload must not strand the user here.
// With no reload needed `proceed` runs one microtask later; with no session (Design System not open) it runs at once.
export function leaveDesignSystemForNavigation( proceed: () => void ) {
	if ( ! hasActiveSession() ) {
		proceed();

		return;
	}

	if ( isSiteSettingsOpenOverPage() ) {
		void returnToPageForNavigation( proceed );

		return;
	}

	leaveForDestination( proceed );
}

function leaveForDestination( proceed: () => void ) {
	leaveDesignSystem( { restoreContext: false } )
		.catch( () => {} )
		.then( proceed );
}

// Design System can be opened from Site Settings, which leaves the kit as the current document. When the kit is also
// the initial document there is no page to return to, and closing Site Settings would exit the editor.
function isSiteSettingsOpenOverPage() {
	const currentDocument = getV1CurrentDocument();

	return (
		currentDocument?.config.type === KIT_DOCUMENT_TYPE &&
		currentDocument.id !== getV1DocumentsManager().getInitialId()
	);
}

async function returnToPageForNavigation( proceed: () => void ) {
	await runCommand( 'panel/global/close' ).catch( () => {} );

	// The command also resolves when the user picks "Don't leave" in the unsaved-changes dialog.
	if ( isSiteSettingsOpenOverPage() ) {
		return;
	}

	leaveForDestination( proceed );
}
