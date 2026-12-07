import { reloadCurrentDocument } from '@elementor/editor-documents';
import { setElementsPanelRestoreTab } from '@elementor/editor-elements-panel';
import { isEditorExperienceEnabled } from '@elementor/editor-sidebar';
import { changeEditMode } from '@elementor/editor-v1-adapters';

import { endSession, selectElement } from './design-system-session';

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

	changeEditMode( 'edit' );

	if ( ! isSidebar || session.globalsChanged ) {
		await reloadCurrentDocument();
	}

	if ( restoreContext && session.context.kind === 'editor' ) {
		selectElement( session.context.elementId );
	}
}
