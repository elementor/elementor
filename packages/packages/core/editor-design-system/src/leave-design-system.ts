import { reloadCurrentDocument } from '@elementor/editor-documents';
import { setElementsPanelRestoreTab } from '@elementor/editor-elements-panel';
import { isEditorExperienceEnabled } from '@elementor/editor-sidebar';
import { changeEditMode, getCurrentEditMode } from '@elementor/editor-v1-adapters';

import { endSession, selectElement } from './design-system-session';

const DESIGN_SYSTEM_EDIT_MODE = 'design-system';

export async function leaveDesignSystem( { restoreContext }: { restoreContext: boolean } ) {
	const session = endSession();

	if ( ! session ) {
		return;
	}

	const isSidebar = isEditorExperienceEnabled();

	// Must run synchronously: the atomic panel can mount as soon as the store closes, before the reload resolves.
	if ( restoreContext && isSidebar && session.context.kind === 'other' ) {
		setElementsPanelRestoreTab( session.context.elementsTab );
	}

	// Leaving can also be a side effect of another mode change (e.g. Ctrl+P preview); never cancel that one.
	if ( getCurrentEditMode() === DESIGN_SYSTEM_EDIT_MODE ) {
		changeEditMode( 'edit' );
	}

	if ( ! isSidebar || session.globalsChanged ) {
		await reloadCurrentDocument();
	}

	if ( restoreContext && session.context.kind === 'editor' ) {
		selectElement( session.context.elementId );
	}
}
