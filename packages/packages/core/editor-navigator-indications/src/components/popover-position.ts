export const STRUCTURE_FILTER_POPOVER_WIDTH_PX = 256;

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

	return {
		left: Math.max( gap, Math.min( left, viewportWidth - STRUCTURE_FILTER_POPOVER_WIDTH_PX - gap ) ),
		top: buttonRect.bottom + STRUCTURE_FILTER_POPOVER_TOP_OFFSET_PX,
	};
};

const positionCacheKey = ( position: { left: number; top: number } ) => `${ position.left },${ position.top }`;

export const subscribeStructureFilterPopoverAnchorPosition = (
	button: HTMLElement,
	isRtl: boolean,
	onPosition: ( position: { left: number; top: number } ) => void
) => {
	const navigator = button.closest( '#elementor-navigator' );
	let lastKey = '';

	const syncPosition = () => {
		const position = getStructureFilterPopoverAnchorPosition( button, isRtl );
		const key = positionCacheKey( position );

		if ( key === lastKey ) {
			return;
		}

		lastKey = key;
		onPosition( position );
	};

	syncPosition();

	// The panel moves by dragging and docking, which change its inline style and classes, and by resizing.
	const mutationObserver = navigator ? new MutationObserver( syncPosition ) : null;
	const resizeObserver = navigator ? new ResizeObserver( syncPosition ) : null;

	if ( navigator ) {
		mutationObserver?.observe( navigator, { attributes: true, attributeFilter: [ 'style', 'class' ] } );
		resizeObserver?.observe( navigator );
	}

	window.addEventListener( 'resize', syncPosition, { passive: true } );

	return () => {
		mutationObserver?.disconnect();
		resizeObserver?.disconnect();
		window.removeEventListener( 'resize', syncPosition );
	};
};
