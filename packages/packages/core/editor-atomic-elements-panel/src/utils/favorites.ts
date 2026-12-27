import { type ExtendedWindow } from '../types';
import { type WidgetsCache } from './get-atomic-widgets';
import { type ElementGroup, type ElementTile } from './group-widgets';
import { trackFavoriteToggled } from './tracking';

export const FAVORITES_CATEGORY = 'favorites';
export const FAVORITES_GROUP_ID = 'favorites';

const FAVORITES_COMMAND = 'favorites/index';
const FAVORITES_TYPE = 'widgets';

export function getFavoriteTypes( widgets: WidgetsCache ) {
	return new Set(
		Object.entries( widgets )
			.filter( ( [ , widget ] ) => widget.categories?.includes( FAVORITES_CATEGORY ) )
			.map( ( [ widgetType ] ) => widgetType )
	);
}

export function buildFavoritesGroup( groups: ElementGroup[], favorites: Set< string >, title: string ) {
	const tiles = groups
		.flatMap( ( group ) => group.tiles )
		.filter( ( tile ) => ! tile.promotionType && favorites.has( tile.widgetType ) );

	return tiles.length ? [ { id: FAVORITES_GROUP_ID, title, tiles } ] : [];
}

export function toggleFavorite( tile: ElementTile, widgets: WidgetsCache, isFavorite: boolean ) {
	const widget = widgets[ tile.widgetType ];
	const data = ( window as unknown as ExtendedWindow ).$e?.data;

	if ( ! widget || ! data ) {
		return;
	}

	const categories = widget.categories ?? [];

	trackFavoriteToggled( tile.widgetType, ! isFavorite );

	if ( isFavorite ) {
		widget.categories = categories.filter( ( category ) => category !== FAVORITES_CATEGORY );
		data.delete( FAVORITES_COMMAND, { type: FAVORITES_TYPE, favorite: tile.widgetType } );

		return;
	}

	widget.categories = [ ...categories, FAVORITES_CATEGORY ];
	data.create( FAVORITES_COMMAND, {}, { type: FAVORITES_TYPE, favorite: tile.widgetType } );
}
