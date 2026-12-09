import * as React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { NoSearchResults } from '@elementor/editor-ui';
import { Box, Typography } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { useAtomicWidgets } from '../hooks/use-atomic-widgets';
import { buildFavoritesGroup, getFavoriteTypes, toggleFavorite } from '../utils/favorites';
import { filterGroups } from '../utils/filter-groups';
import { getPromotionTiles } from '../utils/get-promotion-tiles';
import { type ElementTile, groupWidgets } from '../utils/group-widgets';
import { ElementGroup } from './element-group';
import { ElementsSearch } from './elements-search';
export function ElementsTab() {
	const [ query, setQuery ] = useState( '' );
	const widgets = useAtomicWidgets();
	const allGroups = useMemo( () => groupWidgets( widgets, getPromotionTiles( widgets ) ), [ widgets ] );
	const filteredGroups = filterGroups( allGroups, query );
	const isSearching = query.trim() !== '';
	const [ favorites, setFavorites ] = useState( () => getFavoriteTypes( widgets ) );
	const groups = isSearching
		? filteredGroups
		: [ ...buildFavoritesGroup( filteredGroups, favorites, __( 'Favorites', 'elementor' ) ), ...filteredGroups ];

	useEffect( () => setFavorites( getFavoriteTypes( widgets ) ), [ widgets ] );

	const onToggleFavorite = ( tile: ElementTile ) => {
		toggleFavorite( tile, widgets, favorites.has( tile.widgetType ) );
		setFavorites( getFavoriteTypes( widgets ) );
	};

	return (
		<>
			<ElementsSearch
				value={ query }
				isSearching={ isSearching }
				onChange={ setQuery }
				resultsCount={ groups.reduce( ( total, { tiles } ) => total + tiles.length, 0 ) }
			/>
			<Box sx={ { px: 2, pb: 4 } }>
				{ groups.length === 0 ? (
					<EmptyElements query={ query.trim() } onClear={ () => setQuery( '' ) } />
				) : (
					groups.map( ( group ) => (
						<ElementGroup
							key={ group.id }
							group={ group }
							forceOpen={ isSearching }
							favorites={ favorites }
							onToggleFavorite={ onToggleFavorite }
						/>
					) )
				) }
			</Box>
		</>
	);
}

function EmptyElements( { query, onClear }: { query: string; onClear: () => void } ) {
	if ( query !== '' ) {
		return <NoSearchResults searchValue={ query } onClear={ onClear } />;
	}

	return (
		<Box sx={ { py: 4, textAlign: 'center' } }>
			<Typography variant="body2" color="text.secondary">
				{ __( 'No atomic elements available.', 'elementor' ) }
			</Typography>
		</Box>
	);
}
