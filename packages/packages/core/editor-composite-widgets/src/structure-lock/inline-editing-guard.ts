import {
	getContainerPart,
	getContainerWidgetMarker,
	isContainerStructureLocked,
	type V1Element,
} from '@elementor/editor-elements';

import { findLockingWidgetRoot } from '../closed-structure/find-locking-widget-root';
import { getGeneralEntries, getSectionFields, isRepeater } from '../general/general-fields';
import { getCompositeWidgetDefinition } from '../sync/get-composite-widget-definition';
import { type CompositeWidgetDefinition, type CompositeWidgetField } from '../types';

// An unlocked widget, or content outside a widget (slots included), follows the regular-container rule.
export function isExposedInlineEditing( { element, prop }: { element: V1Element; prop: string } ): boolean {
	const root = findLockingWidgetRoot( element.parent );

	if ( ! root || ! isContainerStructureLocked( root ) ) {
		return true;
	}

	const part = getContainerPart( element );
	const marker = getContainerWidgetMarker( root );
	const definition = marker ? getCompositeWidgetDefinition( marker.id ) : null;

	if ( ! part || ! definition ) {
		return false;
	}

	return getAllFields( definition ).some( ( field ) => field.target.part === part && field.target.prop === prop );
}

function getAllFields( definition: CompositeWidgetDefinition ): CompositeWidgetField[] {
	return getGeneralEntries( definition ).flatMap( ( entry ) =>
		isRepeater( entry ) ? [ ...entry.item_fields, ...( entry.list_fields ?? [] ) ] : getSectionFields( entry )
	);
}
