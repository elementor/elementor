import { type ElementRenderContext } from '@elementor/editor-canvas';
import { getContainer, getContainerPart, getContainerWidgetMarker } from '@elementor/editor-elements';
import { type Props } from '@elementor/editor-props';

import { findOwnerWidgetRoot } from '../closed-structure/find-locking-widget-root';
import { getCompositeWidgetDefinition } from '../sync/get-composite-widget-definition';

export function getWidgetRenderContext( elementId: string ): ElementRenderContext | null {
	const container = getContainer( elementId );
	const root = container ? findOwnerWidgetRoot( container ) : null;
	const marker = getContainerWidgetMarker( root );
	const definition = marker ? getCompositeWidgetDefinition( marker.id ) : null;

	if ( ! marker || ! definition?.has_frontend_handlers ) {
		return null;
	}

	const handlerPart = getContainerPart( container );

	if ( container !== root ) {
		return { handlerPart };
	}

	return {
		handlerPart,
		handlerSettings: {
			handler: marker.id,
			schema: definition.settings?.schema ?? {},
			props: ( marker.config ?? {} ) as Props,
		},
	};
}
