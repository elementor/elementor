import {
	type ElementID,
	getContainer,
	getElementEditorSettings,
	updateElementEditorSettings,
	useElementEditorSettings,
} from '@elementor/editor-elements';

export function getPreviewItemId( rootId: ElementID ): ElementID | null {
	return getElementEditorSettings( rootId )?.preview_item_id ?? null;
}

export function usePreviewItemId( rootId: ElementID ): ElementID | null {
	return useElementEditorSettings( rootId )?.preview_item_id ?? null;
}

// PHP drops editor settings it doesn't know, so the preview is never saved, and there is nothing to mark as modified.
export function setPreviewItemId( rootId: ElementID, itemId: ElementID | null ) {
	updateElementEditorSettings( {
		elementId: rootId,
		settings: { preview_item_id: itemId },
		markAsModified: false,
	} );
	getContainer( rootId )?.view?.render?.();
}
