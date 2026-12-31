import { type SettingsFieldStore } from '@elementor/editor-editing-panel';
import { type ElementID, getElementType } from '@elementor/editor-elements';
import { type AnyTransformable } from '@elementor/editor-props';

import { getHiddenPartSettings, isPartEnabled, setPartEnabled, updatePartSettings } from './part-toggle';
import { type WidgetPartElement } from './use-widget-part-elements';

type HiddenPart = {
	// The element the removable part is toggled under: the widget root or a repeater item.
	scopeId: ElementID;
	// The part the row shows and hides.
	removablePart: string;
	// The part the row's control edits: the removable part itself, or a part nested in it.
	targetPart: string;
};

// A hidden part has no element, so its row binds its control to the settings the part would come back with.
// The element is the scope's, as the widget settings do: history then carries the widget's label, and the
// hidden-part store sends the writes to the part.
export function getHiddenPartElement(
	{ scopeId, removablePart, targetPart }: HiddenPart,
	type: string
): WidgetPartElement | null {
	const elementType = getElementType( type );
	const settings = getHiddenPartSettings( scopeId, removablePart, targetPart );

	if ( ! elementType || ! settings ) {
		return null;
	}

	return {
		element: { id: scopeId, type },
		elementType,
		settings: Object.fromEntries(
			Object.keys( elementType.propsSchema ).map( ( key ) => [
				key,
				( settings[ key ] as AnyTransformable | undefined ) ?? null,
			] )
		),
	};
}

// Editing a hidden part's control shows the part with that value. Once the part is shown (the undo of such an
// edit included), the writes go to the live elements of the target part.
export function createHiddenPartStore( { scopeId, removablePart, targetPart }: HiddenPart ): SettingsFieldStore {
	return {
		read: ( _, keys ) => {
			const settings = getHiddenPartSettings( scopeId, removablePart, targetPart ) ?? {};

			return Object.fromEntries( keys.map( ( key ) => [ key, settings[ key ] ?? null ] ) );
		},
		write: ( _, props ) => {
			if ( isPartEnabled( scopeId, removablePart ) ) {
				updatePartSettings( scopeId, targetPart, props );

				return;
			}

			setPartEnabled( scopeId, removablePart, true, { [ targetPart ]: props } );
		},
	};
}
