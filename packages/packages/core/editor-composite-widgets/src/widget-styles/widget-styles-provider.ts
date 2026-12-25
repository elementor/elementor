import { createStylesProvider, type StylesCollection } from '@elementor/editor-styles-repository';
import { __getState as getState, __subscribeWithSelector as subscribeWithSelector } from '@elementor/store';
import { __ } from '@wordpress/i18n';

import { selectWidgetStyles, selectWidgetStylesById } from '../store/store';

export const WIDGET_STYLES_PROVIDER_KEY = 'composite-widget-styles';

// After the default tag styles (15), before global classes (30).
const WIDGET_STYLES_PRIORITY = 20;

/**
 * Read-only: the server builds the styles from the definitions. `all()` lists the strongest style first, so preset
 * options come before the part defaults they override (the canvas prints them in reverse).
 */
export const widgetStylesProvider = createStylesProvider( {
	key: WIDGET_STYLES_PROVIDER_KEY,
	priority: WIDGET_STYLES_PRIORITY,
	labels: {
		singular: __( 'widget style', 'elementor' ),
		plural: __( 'widget styles', 'elementor' ),
	},
	subscribe: ( callback ) => subscribeToWidgetStyles( callback ),
	actions: {
		all: () => selectWidgetStyles( getState() ),
		get: ( id ) => selectWidgetStylesById( getState() )[ id ] ?? null,
	},
} );

function subscribeToWidgetStyles( callback: ( previous: StylesCollection, current: StylesCollection ) => void ) {
	let previous = selectWidgetStylesById( getState() );

	return subscribeWithSelector( selectWidgetStylesById, ( current ) => {
		callback( previous, current );
		previous = current;
	} );
}
