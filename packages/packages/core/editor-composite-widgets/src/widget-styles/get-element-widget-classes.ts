import { getContainer, getContainerPart, getContainerWidgetMarker, type V1Element } from '@elementor/editor-elements';

import { findLockingWidgetRoot, isRegisteredWidgetRoot } from '../closed-structure/find-locking-widget-root';
import { getCompositeWidgetDefinition } from '../sync/get-composite-widget-definition';
import { getPartClasses } from './get-part-classes';

export function getElementWidgetClasses( elementId: string ): string[] {
	const container = getContainer( elementId );
	const part = getContainerPart( container );

	if ( ! container || ! part ) {
		return [];
	}

	const marker = getContainerWidgetMarker( findOwnWidgetRoot( container ) );
	const definition = marker ? getCompositeWidgetDefinition( marker.id ) : null;

	if ( ! marker || ! definition ) {
		return [];
	}

	return getPartClasses( definition, marker.values )[ part ] ?? [];
}

// A slot is a part of its widget, but the root lookup stops at slots, so it starts above the element.
function findOwnWidgetRoot( container: V1Element ): V1Element | null {
	return isRegisteredWidgetRoot( container ) ? container : findLockingWidgetRoot( container.parent );
}
