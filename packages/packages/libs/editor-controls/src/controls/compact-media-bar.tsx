import { styled } from '@elementor/ui';

import { StyledToggleButtonGroup } from '../components/control-toggle-button-group';

// The row puts 16px between the label and the bar, and each cell is a quarter of the control column
// (half of the row), like the toggle button groups (e.g. Align self): one cell is `(100% - 16px) / 8`.
const ROW_GAP = 16;
const CELLS_PER_ROW = 8;

// The same height as the toggle button groups, borders included.
export const COMPACT_MEDIA_BAR_HEIGHT = 28;

// How faint a muted preview draws: the media the element would come back with while its part is hidden, so
// the pressed "None" cell stays the only strong state in the bar.
export const MUTED_PREVIEW_OPACITY = 0.4;

export function getCompactMediaBarWidth( cells: number ): string {
	return `calc((100% - ${ ROW_GAP }px) * ${ cells } / ${ CELLS_PER_ROW })`;
}

// The bar the compact image and video controls draw: equal cells in a shared frame with rounded ends and
// dividers between the cells, so stacked media rows line their cells up.
export const CompactMediaBar = styled( StyledToggleButtonGroup, {
	shouldForwardProp: ( prop ) => prop !== 'cells',
} )< { cells: number } >( ( { cells } ) => ( {
	display: 'grid',
	flexShrink: 0,
	gridTemplateColumns: `repeat(${ cells }, minmax(0, 1fr))`,
	height: COMPACT_MEDIA_BAR_HEIGHT,
	width: getCompactMediaBarWidth( cells ),
	'& .MuiToggleButton-root': {
		height: '100%',
		minWidth: 0,
	},
} ) );
