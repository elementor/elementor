export const IMAGE_ASPECT_RATIO = '1000 / 618';

export const CARD_WIDTH = 364;
export const MIN_CARD_WIDTH = 300;
export const GRID_GAP = 24;

export const SIDEBAR_WIDTH = 316;
export const SIDEBAR_GAP = 44;

export const getContentWidth = ( columns: number ) =>
	SIDEBAR_WIDTH + SIDEBAR_GAP + columns * CARD_WIDTH + ( columns - 1 ) * GRID_GAP;
