import { type ElementRenderSettings } from '@elementor/editor-canvas';
import { getContainer, getContainerWidgetMarker } from '@elementor/editor-elements';
import { type Props } from '@elementor/editor-props';

import { getCompositeWidgetDefinition } from '../sync/get-composite-widget-definition';

export function getWidgetRenderSettings( elementId: string ): ElementRenderSettings | null {
	const marker = getContainerWidgetMarker( getContainer( elementId ) );
	const settings = marker ? getCompositeWidgetDefinition( marker.id )?.settings : null;

	if ( ! marker || ! settings ) {
		return null;
	}

	return { id: marker.id, schema: settings.schema, props: ( marker.config ?? {} ) as Props };
}
