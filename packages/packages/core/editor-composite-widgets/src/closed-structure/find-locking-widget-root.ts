import {
	findClosestContainer,
	getContainerWidgetMarker,
	isContainerSlot,
	type V1Element,
} from '@elementor/editor-elements';

import { getCompositeWidgetDefinition } from '../sync/get-composite-widget-definition';
import { hasPart, hasWidgetMarkers } from './has-widget-markers';

export function isInsertionLocked( target: V1Element ): boolean {
	return hasWidgetMarkers( target ) && null !== findLockingWidgetRoot( target );
}

export function isElementLocked( element: V1Element ): boolean {
	return hasPart( element ) && null !== findLockingWidgetRoot( element.parent );
}

// A slot is a part of its widget, but the locking lookup stops at slots, so a part starts above itself.
export function findOwnerWidgetRoot( element: V1Element ): V1Element | null {
	return isRegisteredWidgetRoot( element ) ? element : findLockingWidgetRoot( element.parent );
}

// Unlike findOwnerWidgetRoot, a descendant without a part is excluded: it is foreign to the closed structure.
export function findStructureRoot( element: V1Element ): V1Element | null {
	return isRegisteredWidgetRoot( element ) || hasPart( element ) ? findOwnerWidgetRoot( element ) : null;
}

export function findLockingWidgetRoot( start: V1Element | undefined ): V1Element | null {
	// Slot content is regular page content, outside the widget's closed structure.
	const boundary = findClosestContainer(
		start,
		( container ) => isContainerSlot( container ) || isRegisteredWidgetRoot( container )
	);

	return boundary && ! isContainerSlot( boundary ) ? boundary : null;
}

export function isRegisteredWidgetRoot( element: V1Element ): boolean {
	const marker = getContainerWidgetMarker( element );

	return null !== marker && null !== getCompositeWidgetDefinition( marker.id );
}
