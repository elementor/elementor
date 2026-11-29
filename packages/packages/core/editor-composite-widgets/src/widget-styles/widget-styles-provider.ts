import { type StyleDefinition } from '@elementor/editor-styles';
import { createStylesProvider, type StylesCollection } from '@elementor/editor-styles-repository';
import { __getState as getState, __subscribeWithSelector as subscribeWithSelector } from '@elementor/store';
import { __ } from '@wordpress/i18n';

import { selectDefinitions } from '../store/store';
import { type CompositeWidgetDefinitions } from '../types';
import { getWidgetStyleDefinitions } from './get-widget-style-definitions';

export const WIDGET_STYLES_PROVIDER_KEY = 'composite-widget-styles';

// After the default tag styles (15), before global classes (30).
const WIDGET_STYLES_PRIORITY = 20;

/**
 * Read-only: the styles come from the definitions. `all()` lists the strongest style first, so preset options come
 * before the part defaults they override (the canvas prints them in reverse).
 */
export const widgetStylesProvider = createStylesProvider( {
	key: WIDGET_STYLES_PROVIDER_KEY,
	priority: WIDGET_STYLES_PRIORITY,
	labels: {
		singular: __( 'widget style', 'elementor' ),
		plural: __( 'widget styles', 'elementor' ),
	},
	subscribe: ( callback ) => subscribeToDefinitions( callback ),
	actions: {
		all: () => getAllStyles( selectDefinitions( getState() ) ),
		get: ( id ) => toCollection( selectDefinitions( getState() ) )[ id ] ?? null,
	},
} );

function subscribeToDefinitions( callback: ( previous: StylesCollection, current: StylesCollection ) => void ) {
	let previous = toCollection( selectDefinitions( getState() ) );

	return subscribeWithSelector( selectDefinitions, ( definitions ) => {
		const current = toCollection( definitions );

		callback( previous, current );
		previous = current;
	} );
}

function getAllStyles( definitions: CompositeWidgetDefinitions ): StyleDefinition[] {
	return Object.values( definitions ).flatMap( getWidgetStyleDefinitions ).reverse();
}

function toCollection( definitions: CompositeWidgetDefinitions ): StylesCollection {
	return Object.fromEntries( getAllStyles( definitions ).map( ( style ) => [ style.id, style ] ) );
}
