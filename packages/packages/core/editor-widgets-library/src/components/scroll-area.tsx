import * as React from 'react';
import { forwardRef } from 'react';
import { DialogContent } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

export const ScrollArea = forwardRef< HTMLDivElement, React.PropsWithChildren >( ( { children }, ref ) => {
	return (
		<DialogContent
			ref={ ref }
			role="region"
			aria-label={ __( 'Library content', 'elementor' ) }
			sx={ { scrollbarGutter: 'stable both-edges' } }
		>
			{ children }
		</DialogContent>
	);
} );
