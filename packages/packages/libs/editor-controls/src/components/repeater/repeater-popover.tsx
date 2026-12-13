import * as React from 'react';
import { Box, Popover, type PopoverProps } from '@elementor/ui';

const VIEWPORT_BOTTOM_GAP = 16;
const PAPER_TOP_GAP = 4;
const MIN_CONTENT_HEIGHT = 200;

const getAvailableHeight = ( anchorEl: PopoverProps[ 'anchorEl' ] ) => {
	const anchor = typeof anchorEl === 'function' ? anchorEl() : anchorEl;

	if ( ! anchor ) {
		return undefined;
	}

	const spaceBelowAnchor =
		window.innerHeight - anchor.getBoundingClientRect().bottom - PAPER_TOP_GAP - VIEWPORT_BOTTOM_GAP;

	return Math.max( spaceBelowAnchor, MIN_CONTENT_HEIGHT );
};

export const RepeaterPopover = ( { children, width, ...props }: PopoverProps & { width?: number } ) => {
	const maxHeight = props.open ? getAvailableHeight( props.anchorEl ) : undefined;

	return (
		<Popover
			disablePortal
			disableEnforceFocus
			anchorOrigin={ { vertical: 'bottom', horizontal: 'left' } }
			slotProps={ {
				paper: {
					sx: { marginBlockStart: 0.5, width, overflow: 'visible' },
				},
			} }
			{ ...props }
		>
			<Box sx={ { maxHeight, overflowY: 'auto' } }>{ children }</Box>
		</Popover>
	);
};
