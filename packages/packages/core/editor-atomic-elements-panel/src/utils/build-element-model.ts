import { type ElementTile } from './group-widgets';

export function buildElementModel( tile: ElementTile ) {
	const { promotionType, settings, favoritable, ...model } = tile;

	return model;
}
