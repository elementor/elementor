const OFFSCREEN_OFFSET = 10000;

/**
 * Sets a dedicated drag image for a panel tile, so the ghost keeps the tile's rounded corners.
 *
 * Without it, the browser snapshots the tile in place. The tile is not its own stacking context,
 * so the snapshot includes the panel background behind it and the ghost comes out as a square card.
 * A detached `position: fixed` copy is its own stacking context and is painted on its own.
 *
 * Mirrors the legacy editor's draggable helper: render, hand it to `setDragImage`, remove on the next tick.
 *
 * @param event        The tile's dragstart event.
 * @param previewClass Class added to the copy, so the tile can style its drag preview.
 */
export function setDragPreview( event: React.DragEvent< HTMLElement >, previewClass: string ) {
	const source = event.currentTarget;
	const { dataTransfer } = event;

	if ( ! source || typeof dataTransfer?.setDragImage !== 'function' ) {
		return;
	}

	// The grab offset is measured on the tile, so the ghost stays where the user grabbed it.
	const { left, top, width, height } = source.getBoundingClientRect();
	const preview = source.cloneNode( true ) as HTMLElement;

	preview.classList.add( previewClass );
	preview.setAttribute( 'aria-hidden', 'true' );
	preview.removeAttribute( 'id' );

	// Rendered fully opaque and on top, but off-screen: browsers that capture the painted pixels
	// (Firefox, Safari) need it visible, and it must not flash over the panel.
	Object.assign( preview.style, {
		position: 'fixed',
		top: '0',
		left: `-${ OFFSCREEN_OFFSET + width }px`,
		width: `${ width }px`,
		height: `${ height }px`,
		margin: '0',
		pointerEvents: 'none',
	} );

	document.body.appendChild( preview );

	dataTransfer.setDragImage( preview, event.clientX - left, event.clientY - top );

	// The element must be rendered when `setDragImage` reads it, and can be removed right after.
	setTimeout( () => preview.remove() );
}
