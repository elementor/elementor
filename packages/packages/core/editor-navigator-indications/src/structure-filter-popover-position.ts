import { STRUCTURE_FILTER_POPOVER_WIDTH_PX } from './structure-filter-messages';

const STRUCTURE_FILTER_POPOVER_CANVAS_GAP_PX = 8;
const STRUCTURE_FILTER_POPOVER_TOP_OFFSET_PX = 6;

export const getStructureFilterPopoverAnchorPosition = ( button: HTMLElement, isRtl: boolean ) => {
	const navigator = button.closest( '#elementor-navigator' );
	const buttonRect = button.getBoundingClientRect();
	const navigatorRect = navigator?.getBoundingClientRect();
	const viewportWidth = document.documentElement.clientWidth;
	const gap = STRUCTURE_FILTER_POPOVER_CANVAS_GAP_PX;

	let left;

	if ( navigatorRect ) {
		left = isRtl ? navigatorRect.right + gap : navigatorRect.left - STRUCTURE_FILTER_POPOVER_WIDTH_PX - gap;
	} else {
		left = isRtl ? buttonRect.right + gap : buttonRect.left - STRUCTURE_FILTER_POPOVER_WIDTH_PX - gap;
	}

	let clampedLeft = left;

	clampedLeft = Math.max( gap, Math.min( clampedLeft, viewportWidth - STRUCTURE_FILTER_POPOVER_WIDTH_PX - gap ) );

	return {
		left: clampedLeft,
		top: buttonRect.bottom + STRUCTURE_FILTER_POPOVER_TOP_OFFSET_PX,
	};
};
