import { reloadCurrentDocument } from '@elementor/editor-documents';
import { setElementsPanelRestoreTab } from '@elementor/editor-elements-panel';
import { isEditorExperienceEnabled } from '@elementor/editor-sidebar';
import { changeEditMode, getCurrentEditMode } from '@elementor/editor-v1-adapters';

import { endSession, readCurrentDocumentId, selectElement } from './design-system-session';

const DESIGN_SYSTEM_EDIT_MODE = 'design-system';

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
