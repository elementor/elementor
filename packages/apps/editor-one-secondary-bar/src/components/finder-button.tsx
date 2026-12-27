import * as React from 'react';
import { SearchIcon } from '@elementor/icons';
import { Box, IconButton, type Theme } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import {
	SECONDARY_BAR_ACTION_PADDING_INLINE_PX,
	SECONDARY_BAR_DIVIDER_HEIGHT_PX,
	SECONDARY_BAR_DIVIDER_ICON_GAP_PX,
	SECONDARY_BAR_ICON_SIZE_PX,
} from '../constants';

type Props = {
	withLeadingInset?: boolean;
	withTrailingInset?: boolean;
};

export function FinderButton( { withLeadingInset = true, withTrailingInset = true }: Props ) {
	return (
		<Box
			data-testid="editor-one-finder-slot"
			sx={ {
				display: 'flex',
				alignItems: 'center',
				gap: `${ SECONDARY_BAR_DIVIDER_ICON_GAP_PX }px`,
				height: '100%',
				flexShrink: 0,
				paddingInlineStart: withLeadingInset ? `${ SECONDARY_BAR_ACTION_PADDING_INLINE_PX }px` : 0,
				paddingInlineEnd: withTrailingInset ? `${ SECONDARY_BAR_ACTION_PADDING_INLINE_PX }px` : 0,
			} }
		>
			<Box
				aria-hidden="true"
				data-testid="editor-one-finder-divider"
				sx={ ( theme: Theme ) => ( {
					width: '1px',
					height: `${ SECONDARY_BAR_DIVIDER_HEIGHT_PX }px`,
					flexShrink: 0,
					backgroundColor: theme.palette.divider,
					pointerEvents: 'none',
				} ) }
			/>
			<IconButton
				aria-label={ __( 'Finder', 'elementor' ) }
				data-id="finder_button"
				disableRipple
				onClick={ () => window.$e?.route?.( 'finder' ) }
				sx={ {
					height: '100%',
					padding: 0,
					borderRadius: 0,
					'&:hover': {
						backgroundColor: 'transparent',
					},
				} }
			>
				<SearchIcon sx={ { fontSize: SECONDARY_BAR_ICON_SIZE_PX } } />
			</IconButton>
		</Box>
	);
}
