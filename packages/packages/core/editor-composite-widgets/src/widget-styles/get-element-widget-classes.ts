import { getContainer, getContainerPart, getContainerWidgetMarker } from '@elementor/editor-elements';

import { findOwnerWidgetRoot } from '../closed-structure/find-locking-widget-root';
import { getCompositeWidgetDefinition } from '../sync/get-composite-widget-definition';
import { getPartClasses } from './get-part-classes';

export function getElementWidgetClasses( elementId: string ): string[] {
	const container = getContainer( elementId );
	const part = getContainerPart( container );

	if ( ! container || ! part ) {
		return [];
	}

	const marker = getContainerWidgetMarker( findOwnerWidgetRoot( container ) );
	const definition = marker ? getCompositeWidgetDefinition( marker.id ) : null;

	if ( ! marker || ! definition ) {
		return [];
	}

	return getPartClasses( definition, marker.values )[ part ] ?? [];
}
