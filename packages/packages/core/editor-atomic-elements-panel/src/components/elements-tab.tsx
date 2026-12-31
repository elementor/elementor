import * as React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { ElementsTabActionsSlot, useRegisteredElementTiles } from '@elementor/editor-elements-panel';
import {
	ELEMENTS_PANEL_NOTICE_SLOT_CHANGED_EVENT,
	ElementsPanelNoticeArea,
} from '@elementor/editor-elements-panel-notice';
import { NoSearchResults } from '@elementor/editor-ui';
import { Box, Typography } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { useAtomicWidgets } from '../hooks/use-atomic-widgets';
import { useCustomCategoryWidgets } from '../hooks/use-custom-category-widgets';
import { buildFavoritesGroup, getFavoriteTypes, toggleFavorite } from '../utils/favorites';
import { filterGroups } from '../utils/filter-groups';
import { getCustomCategories } from '../utils/get-custom-categories';
import { getPromotionTiles } from '../utils/get-promotion-tiles';
import { type ElementTile, groupWidgets } from '../utils/group-widgets';
import { trackSearch } from '../utils/tracking';
import { ElementGroup } from './element-group';
import { ElementsSearch } from './elements-search';

type ElementsTabProps = {
	showPromotion?: boolean;
};

export function ElementsTab( { showPromotion = true }: ElementsTabProps ) {
	const [ query, setQuery ] = useState( '' );
	const atomicWidgets = useAtomicWidgets();
	const customCategoryWidgets = useCustomCategoryWidgets();
	const widgets = useMemo(
		() => ( { ...atomicWidgets, ...customCategoryWidgets } ),
		[ atomicWidgets, customCategoryWidgets ]
	);
	const registeredTiles = useRegisteredElementTiles();
	const allGroups = useMemo(
		() => groupWidgets( widgets, getPromotionTiles( widgets ), registeredTiles, getCustomCategories() ),
		[ widgets, registeredTiles ]
	);
	const filteredGroups = filterGroups( allGroups, query );
	const isSearching = query.trim() !== '';
	const [ favorites, setFavorites ] = useState( () => getFavoriteTypes( widgets ) );
	const groups = isSearching
		? filteredGroups
		: [ ...buildFavoritesGroup( filteredGroups, favorites, __( 'Favorites', 'elementor' ) ), ...filteredGroups ];

	const resultsCount = groups.reduce( ( total, { tiles } ) => total + tiles.length, 0 );

	useEffect( () => setFavorites( getFavoriteTypes( widgets ) ), [ widgets ] );

	useEffect( () => {
		if ( isSearching ) {
			trackSearch( query, resultsCount );
		}
	}, [ query, isSearching, resultsCount ] );

	useEffect( () => {
		window.dispatchEvent( new Event( ELEMENTS_PANEL_NOTICE_SLOT_CHANGED_EVENT ) );

		return () => {
			window.dispatchEvent( new Event( ELEMENTS_PANEL_NOTICE_SLOT_CHANGED_EVENT ) );
		};
	}, [ showPromotion ] );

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
				resultsCount={ resultsCount }
			/>
			<ElementsTabActionsSlot />
			{ showPromotion ? <ElementsPanelNoticeArea /> : null }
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
