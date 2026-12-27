import {
	getContainerPart,
	getContainerWidgetMarker,
	isContainerStructureLocked,
	type V1Element,
} from '@elementor/editor-elements';

import { findLockingWidgetRoot } from '../closed-structure/find-locking-widget-root';
import { getGeneralEntries, getSectionFields, isPartField, isRepeater, isSlotField } from '../general/general-fields';
import { getCompositeWidgetDefinition } from '../sync/get-composite-widget-definition';
import { type CompositeWidgetDefinition, type CompositeWidgetField, type CompositeWidgetSectionField } from '../types';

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

	return getPropFields( definition ).some( ( field ) => field.target.part === part && field.target.prop === prop );
}

function getPropFields( definition: CompositeWidgetDefinition ): CompositeWidgetField[] {
	return getGeneralEntries( definition )
		.flatMap( ( entry ): CompositeWidgetSectionField[] =>
			isRepeater( entry ) ? [ ...entry.item_fields, ...( entry.list_fields ?? [] ) ] : getSectionFields( entry )
		)
		.filter( isPropField );
}

// Slot and setting fields expose no element prop, so they never allow inline editing.
function isPropField( field: CompositeWidgetSectionField ): field is CompositeWidgetField {
	return isPartField( field ) && ! isSlotField( field );
}
