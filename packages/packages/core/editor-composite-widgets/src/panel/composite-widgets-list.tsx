import * as React from 'react';
import { endDragElementFromPanel, startDragElementFromPanel } from '@elementor/editor-canvas';
import { NoSearchResults } from '@elementor/editor-ui';
import { Box, Typography } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { type CompositeWidgetDefinition } from '../types';
import { buildCompositeDropModel } from './build-composite-drop-model';
import { CompositeWidgetItem } from './composite-widget-item';
import { filterCompositeWidgets } from './filter-composite-widgets';
import { placeDraftWidget } from './place-draft-widget';
import { useDraftCompositeWidgets, useListedCompositeWidgets } from './use-listed-composite-widgets';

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

const renderDraftItem = ( definition: CompositeWidgetDefinition ) => (
	<CompositeWidgetItem
		definition={ definition }
		disabled={ definition.insertable === false }
		onClick={ () => placeDraftWidget( definition ) }
	/>
);

const renderGrid = ( items: CompositeWidgetDefinition[], renderItem: RenderCompositeWidgetItem ) => (
	<Box
		role="list"
		sx={ {
			display: 'grid',
			gridTemplateColumns: `repeat(auto-fill, minmax(min(${ TILE_MIN_WIDTH }px, ${ MAX_TILE_SHARE }), 1fr))`,
			gap: `${ GAP }px`,
		} }
	>
		{ items.map( ( definition ) => (
			<Box key={ definition.id } role="listitem" sx={ { minWidth: 0 } }>
				{ renderItem( definition ) }
			</Box>
		) ) }
	</Box>
);

export function CompositeWidgetsList( { renderItem, searchQuery = '', onClearSearch }: CompositeWidgetsListProps ) {
	const definitions = useListedCompositeWidgets();
	const drafts = useDraftCompositeWidgets();

	if ( ! definitions.length && ! drafts.length ) {
		return null;
	}

	const matches = filterCompositeWidgets( definitions, searchQuery );
	const draftMatches = filterCompositeWidgets( drafts, searchQuery );

	if ( ! matches.length && ! draftMatches.length ) {
		return onClearSearch ? <NoSearchResults searchValue={ searchQuery.trim() } onClear={ onClearSearch } /> : null;
	}

	return (
		<>
			{ !! matches.length &&
				renderGrid(
					matches,
					( definition ) =>
						renderItem?.( definition ) ?? renderDefaultItem( definition, !! searchQuery.trim() )
				) }
			{ !! draftMatches.length && (
				<Box sx={ { mt: matches.length ? 2 : 0 } }>
					<Typography variant="caption" color="text.secondary" sx={ { display: 'block', mb: 1 } }>
						{ __( 'In progress', 'elementor' ) }
					</Typography>
					{ renderGrid( draftMatches, renderDraftItem ) }
				</Box>
			) }
		</>
	);
}
