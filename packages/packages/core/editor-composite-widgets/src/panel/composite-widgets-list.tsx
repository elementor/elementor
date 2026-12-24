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

// Like the Elements tab: as many tiles per row as this width allows, but never fewer than 3.
const TILE_MIN_WIDTH = 84;
const MIN_TILES_PER_ROW = 3;
const GAP = 4;
const MAX_TILE_SHARE = `calc((100% - ${ ( MIN_TILES_PER_ROW - 1 ) * GAP }px) / ${ MIN_TILES_PER_ROW })`;

const getAddContext = ( fromSearch: boolean ) => ( {
	panel: 'atomic',
	tab: 'my_widgets',
	category: 'components',
	add_method: 'drag',
	from_search: fromSearch,
	switched_from_atomic: false,
} );

const renderDefaultItem = ( definition: CompositeWidgetDefinition, fromSearch = false ) => {
	const disabled = definition.insertable === false;

	return (
		<CompositeWidgetItem
			definition={ definition }
			disabled={ disabled }
			draggable={ ! disabled }
			onDragStart={ ( event ) =>
				startDragElementFromPanel(
					buildCompositeDropModel( definition ),
					event,
					undefined,
					getAddContext( fromSearch )
				)
			}
			onDragEnd={ endDragElementFromPanel }
		/>
	);
};

export function CompositeWidgetsList( { renderItem, searchQuery = '', onClearSearch }: CompositeWidgetsListProps ) {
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
				gridTemplateColumns: `repeat(auto-fill, minmax(min(${ TILE_MIN_WIDTH }px, ${ MAX_TILE_SHARE }), 1fr))`,
				gap: `${ GAP }px`,
			} }
		>
			{ matches.map( ( definition ) => (
				<Box key={ definition.id } role="listitem" sx={ { minWidth: 0 } }>
					{ renderItem?.( definition ) ?? renderDefaultItem( definition, !! searchQuery.trim() ) }
				</Box>
			) ) }
		</Box>
	);
}
