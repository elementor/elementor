export const IMAGE_ASPECT_RATIO = '1000 / 618';

export const CARD_WIDTH = 364;
export const GRID_GAP = 24;

export const getGridWidth = ( columns: number ) => columns * CARD_WIDTH + ( columns - 1 ) * GRID_GAP;
