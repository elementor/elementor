import {
	type ElementID,
	getContainer,
	getElementEditorSettings,
	updateElementEditorSettings,
	useElementEditorSettings,
} from '@elementor/editor-elements';

const PREVIEW_ITEM_KEY = 'preview_item_id';

type PreviewSettings = { [ PREVIEW_ITEM_KEY ]?: ElementID | null };

export function getPreviewItemId( rootId: ElementID ): ElementID | null {
	return readPreviewItemId( getElementEditorSettings( rootId ) );
}

export function usePreviewItemId( rootId: ElementID ): ElementID | null {
	return readPreviewItemId( useElementEditorSettings( rootId ) );
}

// PHP drops editor settings it doesn't know, so the preview is never saved.
export function setPreviewItemId( rootId: ElementID, itemId: ElementID | null ) {
	const settings: PreviewSettings = { [ PREVIEW_ITEM_KEY ]: itemId };

	updateElementEditorSettings( { elementId: rootId, settings: settings as never } );
	getContainer( rootId )?.view?.render?.();
}

function readPreviewItemId( editorSettings: unknown ): ElementID | null {
	return ( editorSettings as PreviewSettings | undefined )?.[ PREVIEW_ITEM_KEY ] ?? null;
}
