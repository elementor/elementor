import { useEffect, useState } from 'react';
import { type ElementID } from '@elementor/editor-elements';
import { __privateListenTo as listenTo, windowEvent } from '@elementor/editor-v1-adapters';

import { WIDGET_MARKER_CHANGE_EVENT } from '../widget-marker/write-widget-marker';
import { readWidgetConfig, type WidgetConfig } from './widget-config';

export function useWidgetConfig( rootId: ElementID ): WidgetConfig {
	const [ config, setConfig ] = useState( () => readWidgetConfig( rootId ) );

	useEffect( () => {
		const update = () => setConfig( readWidgetConfig( rootId ) );

		update();

		return listenTo( windowEvent( WIDGET_MARKER_CHANGE_EVENT ), update );
	}, [ rootId ] );

	return config;
}
