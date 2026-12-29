import * as React from 'react';
import { forwardRef } from 'react';
import { Box } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

export const ScrollArea = forwardRef< HTMLDivElement, React.PropsWithChildren >( ( { children }, ref ) => {
	return (
		<Box
			ref={ ref }
			role="region"
			aria-label={ __( 'Library content', 'elementor' ) }
			sx={ { flexGrow: 1, overflow: 'auto', scrollbarGutter: 'stable both-edges', px: 4, pb: 6 } }
		>
			{ children }
		</Box>
	);
} );
