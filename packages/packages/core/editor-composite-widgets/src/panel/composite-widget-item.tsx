import * as React from 'react';
import { EllipsisWithTooltip } from '@elementor/editor-ui';
import { Box, ButtonBase, Stack, Typography } from '@elementor/ui';

import { type CompositeWidgetDefinition } from '../types';
import { CompositeWidgetsEicon } from './composite-widgets-eicon';

export type CompositeWidgetItemProps = {
	definition: CompositeWidgetDefinition;
	disabled?: boolean;
	draggable?: boolean;
	onDragStart?: React.DragEventHandler;
	onDragEnd?: React.DragEventHandler;
	onClick?: () => void;
	endSlot?: React.ReactNode;
};

const PREVIEW_CLASS = 'e-composite-widget-tile-preview';

export function CompositeWidgetItem( {
	definition,
	disabled = true,
	draggable,
	onDragStart,
	onDragEnd,
	onClick,
	endSlot,
}: CompositeWidgetItemProps ) {
	return (
		<Box sx={ { position: 'relative', minWidth: 0 } }>
			<ButtonBase
				disabled={ disabled }
				draggable={ draggable }
				onClick={ onClick }
				onDragStart={ onDragStart }
				onDragEnd={ onDragEnd }
				sx={ {
					width: '100%',
					flexDirection: 'column',
					justifyContent: 'flex-start',
					gap: 0.5,
					p: 0.5,
					borderRadius: 1,
					opacity: disabled ? 0.5 : 1,
					'&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main' },
					'&:hover, &.Mui-focusVisible': {
						[ `& .${ PREVIEW_CLASS }` ]: { backgroundColor: 'action.selected' },
					},
				} }
			>
				<Stack
					className={ PREVIEW_CLASS }
					alignItems="center"
					justifyContent="center"
					sx={ {
						width: '100%',
						height: 72,
						borderRadius: 1,
						backgroundColor: 'action.hover',
						transition: 'background-color 0.3s',
					} }
				>
					<CompositeWidgetsEicon />
				</Stack>
				<EllipsisWithTooltip
					title={ definition.title }
					as={ Typography }
					variant="caption"
					color="text.secondary"
					sx={ { maxWidth: '100%', textAlign: 'center', fontSize: 11, letterSpacing: 0 } }
				/>
			</ButtonBase>
			{ endSlot && <Box sx={ { position: 'absolute', top: 4, insetInlineEnd: 4 } }>{ endSlot }</Box> }
		</Box>
	);
}
