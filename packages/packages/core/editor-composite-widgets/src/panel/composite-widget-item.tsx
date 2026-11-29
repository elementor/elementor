import * as React from 'react';
import { EllipsisWithTooltip } from '@elementor/editor-ui';
import { Box, ListItemButton, ListItemIcon, Typography } from '@elementor/ui';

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
		<ListItemButton
			disabled={ disabled }
			draggable={ draggable }
			onDragStart={ onDragStart }
			onDragEnd={ onDragEnd }
			shape="rounded"
			sx={ {
				border: 'solid 1px',
				borderColor: 'divider',
				py: 0.5,
				px: 1,
				display: 'flex',
				width: '100%',
				alignItems: 'center',
				gap: 1,
			} }
		>
			<Box display="flex" alignItems="center" gap={ 1 } minWidth={ 0 } flexGrow={ 1 } onClick={ onClick }>
				<ListItemIcon size="tiny">
					<CompositeWidgetsEicon />
				</ListItemIcon>
				<Box display="flex" flex={ 1 } minWidth={ 0 } px={ 1 }>
					<EllipsisWithTooltip
						title={ definition.title }
						as={ Typography }
						variant="caption"
						color="text.primary"
					/>
				</Box>
			</Box>
			{ endSlot }
		</ListItemButton>
	);
}
