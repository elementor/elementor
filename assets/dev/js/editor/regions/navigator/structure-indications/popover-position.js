const STRUCTURE_FILTER_POPOVER_CANVAS_GAP_PX = 8;
const STRUCTURE_FILTER_POPOVER_TOP_OFFSET_PX = 6;
const STRUCTURE_FILTER_POPOVER_WIDTH_PX = 256;

export const getStructureFilterPopoverPosition = ( button ) => {
	const navigator = button.closest( '#elementor-navigator' );
	const buttonBounds = button.getBoundingClientRect();
	const navigatorBounds = navigator?.getBoundingClientRect();
	const viewportWidth = document.documentElement.clientWidth;
	const rtl = 'rtl' === getComputedStyle( button ).direction;
	const popoverWidthPx = Math.min(
		STRUCTURE_FILTER_POPOVER_WIDTH_PX,
		viewportWidth - ( STRUCTURE_FILTER_POPOVER_CANVAS_GAP_PX * 2 ),
	);
	const gap = STRUCTURE_FILTER_POPOVER_CANVAS_GAP_PX;

	let left;

	if ( navigatorBounds ) {
		left = rtl ? navigatorBounds.right + gap : navigatorBounds.left - popoverWidthPx - gap;
	} else {
		left = rtl ? buttonBounds.right + gap : buttonBounds.left - popoverWidthPx - gap;
	}

	left = Math.max( gap, Math.min( left, viewportWidth - popoverWidthPx - gap ) );

	return {
		left,
		top: buttonBounds.bottom + STRUCTURE_FILTER_POPOVER_TOP_OFFSET_PX,
	};
};
