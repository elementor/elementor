import * as React from 'react';
import { useCallback, useId, useState } from 'react';
import { Box, Link, Typography } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

const COLLAPSED_LINES = 4;

const COLLAPSED_SX = {
	display: '-webkit-box',
	WebkitLineClamp: COLLAPSED_LINES,
	WebkitBoxOrient: 'vertical',
	overflow: 'hidden',
};

export function ExpandableDescription( { children }: { children: string } ) {
	const id = useId();
	const [ isExpanded, setIsExpanded ] = useState( false );
	const [ isOverflowing, setIsOverflowing ] = useState( false );

	const measure = useCallback( ( element: HTMLElement | null ) => {
		if ( element ) {
			setIsOverflowing( element.scrollHeight > element.clientHeight );
		}
	}, [] );

	return (
		<Box>
			<Typography
				id={ id }
				ref={ measure }
				variant="body2"
				color="text.primary"
				sx={ { whiteSpace: 'pre-wrap', ...( ! isExpanded && COLLAPSED_SX ) } }
			>
				{ children }
			</Typography>
			{ isOverflowing && (
				<Link
					component="button"
					variant="caption"
					color="text.secondary"
					underline="always"
					aria-expanded={ isExpanded }
					aria-controls={ id }
					onClick={ () => setIsExpanded( ! isExpanded ) }
					sx={ { mt: 0.5 } }
				>
					{ isExpanded ? __( 'Show less', 'elementor' ) : __( 'Show more', 'elementor' ) }
				</Link>
			) }
		</Box>
	);
}
