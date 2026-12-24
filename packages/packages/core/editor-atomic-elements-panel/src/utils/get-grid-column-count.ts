// The tile grid fits as many columns as the panel width allows, so the count is read from the rendered grid.
export function getGridColumnCount( tile: HTMLElement ): number {
	const grid = tile.closest< HTMLElement >( '[data-tile-grid]' );

	if ( ! grid ) {
		return 1;
	}

	const tracks = getComputedStyle( grid ).gridTemplateColumns.split( ' ' ).filter( Boolean );

	return Math.max( tracks.length, 1 );
}
