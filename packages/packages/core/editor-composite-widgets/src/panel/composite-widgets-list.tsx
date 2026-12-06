import * as React from 'react';
import { endDragElementFromPanel, startDragElementFromPanel } from '@elementor/editor-canvas';
import { Box } from '@elementor/ui';

import { type CompositeWidgetDefinition } from '../types';
import { buildCompositeDropModel } from './build-composite-drop-model';
import { CompositeWidgetItem } from './composite-widget-item';
import { useListedCompositeWidgets } from './use-listed-composite-widgets';

export type RenderCompositeWidgetItem = ( definition: CompositeWidgetDefinition ) => React.ReactNode;

export type CompositeWidgetsListProps = {
	renderItem?: RenderCompositeWidgetItem;
};

const TILES_PER_ROW = 3;

const renderDefaultItem: RenderCompositeWidgetItem = ( definition ) => {
	const disabled = definition.insertable === false;

	return (
		<CompositeWidgetItem
			definition={ definition }
			disabled={ disabled }
			draggable={ ! disabled }
			onDragStart={ ( event ) => startDragElementFromPanel( buildCompositeDropModel( definition ), event ) }
			onDragEnd={ endDragElementFromPanel }
		/>
	);
};

export function CompositeWidgetsList( { renderItem = renderDefaultItem }: CompositeWidgetsListProps ) {
	const definitions = useListedCompositeWidgets();

	if ( ! definitions.length ) {
		return null;
	}

	return (
		<Box
			role="list"
			sx={ { display: 'grid', gridTemplateColumns: `repeat(${ TILES_PER_ROW }, minmax(0, 1fr))`, gap: 0.5 } }
		>
			{ definitions.map( ( definition ) => (
				<Box key={ definition.id } role="listitem" sx={ { minWidth: 0 } }>
					{ renderItem( definition ) }
				</Box>
			) ) }
		</Box>
	);
}
