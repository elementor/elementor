import { type RegisteredElementTile, registerElementTiles } from '@elementor/editor-elements-panel';
import { __privateListenTo as listenTo, v1ReadyEvent } from '@elementor/editor-v1-adapters';
import {
	__createSelector as createSelector,
	__getState as getState,
	__subscribeWithSelector as subscribeWithSelector,
} from '@elementor/store';

import { selectDefinitions } from '../store/store';
import { type CompositeWidgetDefinition } from '../types';
import { buildCompositeDropModel } from './build-composite-drop-model';

export const ELEMENT_TILES_SOURCE_ID = 'composite-widgets';
export const CONTENT_GROUP_ID = 'basic';

let unsubscribe: ( () => void ) | null = null;

const isBuiltInTile = ( definition: CompositeWidgetDefinition ) =>
	definition.source === 'code' && ! definition.archived && definition.insertable !== false;

export const selectBuiltInWidgets = createSelector( selectDefinitions, ( definitions ) =>
	Object.values( definitions ).filter( isBuiltInTile )
);

/**
 * Built-in widgets are listed with the regular elements, not in My Elements. The store exists only once
 * the editor is ready, and definitions can be reloaded later, so the tiles follow the store.
 */
export function initElementTiles() {
	listenTo( v1ReadyEvent(), () => {
		if ( unsubscribe ) {
			return;
		}

		registerTiles( selectBuiltInWidgets( getState() ) );
		unsubscribe = subscribeWithSelector( selectBuiltInWidgets, registerTiles );
	} );
}

function registerTiles( definitions: CompositeWidgetDefinition[] ) {
	registerElementTiles( ELEMENT_TILES_SOURCE_ID, definitions.map( toTile ) );
}

export function toTile( definition: CompositeWidgetDefinition ): RegisteredElementTile {
	const { elType, custom } = buildCompositeDropModel( definition );

	return {
		elType,
		widgetType: definition.id,
		title: definition.title,
		icon: definition.icon,
		keywords: definition.keywords,
		groupId: CONTENT_GROUP_ID,
		favoritable: false,
		custom,
	};
}
