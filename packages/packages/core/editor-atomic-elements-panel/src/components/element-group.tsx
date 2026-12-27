import * as React from 'react';
import { useId, useState } from 'react';
import { ChevronDownIcon } from '@elementor/icons';
import { Box, ButtonBase, Collapse, Typography } from '@elementor/ui';

import { MIN_TILES_PER_ROW, TILE_MIN_WIDTH } from '../consts';
import { type ElementGroup as ElementGroupData, type ElementTile as ElementTileData } from '../utils/group-widgets';
import { trackSectionToggled } from '../utils/tracking';
import { ElementTile } from './element-tile';

type ElementGroupProps = {
	group: ElementGroupData;
	forceOpen?: boolean;
	favorites?: Set< string >;
	onToggleFavorite?: ( tile: ElementTileData ) => void;
};

const COLUMN_GAP = 4;
// A tile never needs more than its share of a full row, so narrow panels still fit the minimum number per row.
const MAX_TILE_SHARE = `calc((100% - ${ ( MIN_TILES_PER_ROW - 1 ) * COLUMN_GAP }px) / ${ MIN_TILES_PER_ROW })`;

export function ElementGroup( { group, forceOpen = false, favorites, onToggleFavorite }: ElementGroupProps ) {
	const [ isExpanded, setIsExpanded ] = useState( group.isOpenByDefault ?? true );
	const isOpen = isExpanded || forceOpen;
	const contentId = useId();

	const onHeaderClick = () => {
		if ( ! forceOpen ) {
			trackSectionToggled( group.id, ! isExpanded );
		}

		setIsExpanded( ! isExpanded );
	};

	return (
		<Box
			sx={ {
				// Let the divider run edge to edge, like the section dividers of the editing panel.
				mx: -2,
				px: 2,
				'&:not(:last-of-type)': { borderBottom: 1, borderColor: 'divider' },
			} }
		>
			<ButtonBase
				aria-expanded={ isOpen }
				data-nav-item="header"
				data-group-id={ group.id }
				aria-controls={ contentId }
				onClick={ onHeaderClick }
				sx={ {
					width: '100%',
					justifyContent: 'space-between',
					minHeight: 43,
					py: 1,
					'&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main' },
				} }
			>
				<Typography variant="subtitle2" fontWeight={ 700 }>
					{ group.title }
				</Typography>
				<ChevronDownIcon
					fontSize="tiny"
					sx={ {
						transform: isOpen ? 'none' : 'rotate(-90deg)',
						'.rtl &': { transform: isOpen ? 'none' : 'rotate(90deg)' },
					} }
				/>
			</ButtonBase>
			<Collapse in={ isOpen } id={ contentId } unmountOnExit>
				<Box
					data-tile-grid
					sx={ {
						display: 'grid',
						gridTemplateColumns: `repeat(auto-fill, minmax(min(${ TILE_MIN_WIDTH }px, ${ MAX_TILE_SHARE }), 1fr))`,
						columnGap: `${ COLUMN_GAP }px`,
						rowGap: 1.25,
						// Cancel the tile's own padding so the previews line up with the heading and search edges.
						mx: -0.5,
						pb: 2,
					} }
				>
					{ group.tiles.map( ( tile ) => (
						<ElementTile
							key={ tile.widgetType }
							tile={ tile }
							groupId={ group.id }
							isFavorite={ favorites?.has( tile.widgetType ) }
							isSearchResult={ forceOpen }
							onToggleFavorite={ onToggleFavorite }
						/>
					) ) }
				</Box>
			</Collapse>
		</Box>
	);
}
