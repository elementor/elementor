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

const positionCacheKey = ( position ) => `${ position.left },${ position.top }`;

export const subscribeStructureFilterPopoverPosition = ( button, onPosition ) => {
	const navigator = button.closest( '#elementor-navigator' );
	let frameId = 0;
	let lastKey = '';

	const syncPosition = () => {
		const position = getStructureFilterPopoverPosition( button );
		const key = positionCacheKey( position );

		if ( key === lastKey ) {
			return;
		}

		lastKey = key;
		onPosition( position );
	};

	const trackFrame = () => {
		syncPosition();
		frameId = window.requestAnimationFrame( trackFrame );
	};

	frameId = window.requestAnimationFrame( trackFrame );

	const resizeObserver = navigator ? new ResizeObserver( syncPosition ) : null;

	resizeObserver?.observe( navigator );
	window.addEventListener( 'resize', syncPosition, { passive: true } );

	return () => {
		window.cancelAnimationFrame( frameId );
		resizeObserver?.disconnect();
		window.removeEventListener( 'resize', syncPosition );
	};
};
