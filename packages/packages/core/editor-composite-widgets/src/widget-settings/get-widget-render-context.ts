import { type ElementRenderContext } from '@elementor/editor-canvas';
import { getContainer, getContainerWidgetMarker } from '@elementor/editor-elements';
import { type Props } from '@elementor/editor-props';

import { getCompositeWidgetDefinition } from '../sync/get-composite-widget-definition';

export function getWidgetRenderContext( elementId: string ): ElementRenderContext | null {
	const marker = getContainerWidgetMarker( getContainer( elementId ) );
	const settings = marker ? getCompositeWidgetDefinition( marker.id )?.settings : null;

	if ( ! marker || ! settings ) {
		return null;
	}

	return {
		handlerSettings: { handler: marker.id, schema: settings.schema, props: ( marker.config ?? {} ) as Props },
	};
}
