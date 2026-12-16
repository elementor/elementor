import * as React from 'react';
import { endDragElementFromPanel, startDragElementFromPanel } from '@elementor/editor-canvas';
import { NoSearchResults } from '@elementor/editor-ui';
import { Box } from '@elementor/ui';

import { type CompositeWidgetDefinition } from '../types';
import { buildCompositeDropModel } from './build-composite-drop-model';
import { CompositeWidgetItem } from './composite-widget-item';
import { filterCompositeWidgets } from './filter-composite-widgets';
import { useListedCompositeWidgets } from './use-listed-composite-widgets';

export type RenderCompositeWidgetItem = ( definition: CompositeWidgetDefinition ) => React.ReactNode;

export type CompositeWidgetsListProps = {
	renderItem?: RenderCompositeWidgetItem;
	searchQuery?: string;
	onClearSearch?: () => void;
};

// The narrowest a tile gets, like the Elements tab: the panel fits as many per row as this allows.
const TILE_MIN_WIDTH = 72;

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

export function CompositeWidgetsList( {
	renderItem = renderDefaultItem,
	searchQuery = '',
	onClearSearch,
}: CompositeWidgetsListProps ) {
	const definitions = useListedCompositeWidgets();

	if ( ! definitions.length ) {
		return null;
	}

	const matches = filterCompositeWidgets( definitions, searchQuery );

	if ( ! matches.length ) {
		return onClearSearch ? <NoSearchResults searchValue={ searchQuery.trim() } onClear={ onClearSearch } /> : null;
	}

	return (
		<Box
			role="list"
			sx={ {
				display: 'grid',
				gridTemplateColumns: `repeat(auto-fill, minmax(${ TILE_MIN_WIDTH }px, 1fr))`,
				gap: 0.5,
			} }
		>
			{ matches.map( ( definition ) => (
				<Box key={ definition.id } role="listitem" sx={ { minWidth: 0 } }>
					{ renderItem( definition ) }
				</Box>
			) ) }
		</Box>
	);
}
