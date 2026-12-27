export const HIGHLIGHT_CHANGE_EVENT = 'elementor/canvas/highlight-change';

let highlightedElementId: string | null = null;

export function highlightElement( elementId: string | null ) {
	highlightedElementId = elementId;

	window.dispatchEvent( new CustomEvent( HIGHLIGHT_CHANGE_EVENT ) );
}

export function getHighlightedElementId(): string | null {
	return highlightedElementId;
}
