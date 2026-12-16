import * as React from 'react';
import { useId, useState } from 'react';
import { ChevronDownIcon } from '@elementor/icons';
import { Box, ButtonBase, Collapse, Typography } from '@elementor/ui';

import { TILE_MIN_WIDTH } from '../consts';
import { type ElementGroup as ElementGroupData, type ElementTile as ElementTileData } from '../utils/group-widgets';
import { ElementTile } from './element-tile';

type ElementGroupProps = {
	group: ElementGroupData;
	forceOpen?: boolean;
	favorites?: Set< string >;
	onToggleFavorite?: ( tile: ElementTileData ) => void;
};

export function ElementGroup( { group, forceOpen = false, favorites, onToggleFavorite }: ElementGroupProps ) {
	const [ isExpanded, setIsExpanded ] = useState( true );
	const isOpen = isExpanded || forceOpen;
	const contentId = useId();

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
				onClick={ () => setIsExpanded( ( expanded ) => ! expanded ) }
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
						gridTemplateColumns: `repeat(auto-fill, minmax(${ TILE_MIN_WIDTH }px, 1fr))`,
						columnGap: 0.5,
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
							onToggleFavorite={ onToggleFavorite }
						/>
					) ) }
				</Box>
			</Collapse>
		</Box>
	);
}
