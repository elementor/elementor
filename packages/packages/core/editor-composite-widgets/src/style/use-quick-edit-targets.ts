import { getElementClassesProp, getElementLocalStyle } from '@elementor/editor-editing-panel';
import { type ElementID, getContainer, styleRerenderEvents } from '@elementor/editor-elements';
import { type StyleDefinitionID } from '@elementor/editor-styles';
import { commandEndEvent } from '@elementor/editor-v1-adapters';

import { findWidgetPart, findWidgetPartIds } from '../general/find-widget-part';
import { toWidgetPartElement, type WidgetPartElement } from '../general/use-widget-part-elements';
import { useThrottledListenTo } from '../hooks/use-throttled-listen-to';
import { type CompositeWidgetQuickEdit } from '../types';

export type QuickEditTargets = {
	readTarget: WidgetPartElement;
	readStyleId: StyleDefinitionID | null;
	classesProp: string;
	elementIds: ElementID[];
};

export type QuickEditTargetsByField = Map< CompositeWidgetQuickEdit, QuickEditTargets | null >;

const QUICK_EDIT_TARGETS_EVENTS = [
	...styleRerenderEvents,
	commandEndEvent( 'document/elements/set-settings' ),
	commandEndEvent( 'document/elements/create' ),
	commandEndEvent( 'document/elements/delete' ),
	commandEndEvent( 'document/elements/duplicate' ),
];

export function useQuickEditTargets(
	rootId: ElementID,
	quickEdits: CompositeWidgetQuickEdit[]
): QuickEditTargetsByField {
	return useThrottledListenTo(
		QUICK_EDIT_TARGETS_EVENTS,
		() => getQuickEditTargetsByField( rootId, quickEdits ),
		[ rootId, quickEdits ],
		{ enabled: quickEdits.length > 0 }
	);
}

function getQuickEditTargetsByField(
	rootId: ElementID,
	quickEdits: CompositeWidgetQuickEdit[]
): QuickEditTargetsByField {
	return new Map(
		quickEdits.map( ( quickEdit ) => [ quickEdit, getQuickEditTargets( rootId, quickEdit.targets ) ] )
	);
}

function getQuickEditTargets( rootId: ElementID, parts: string[] ): QuickEditTargets | null {
	const root = getContainer( rootId );

	if ( ! root ) {
		return null;
	}

	const firstContainer = parts.map( ( part ) => findWidgetPart( root, part ) ).find( Boolean );
	const readTarget = firstContainer ? toWidgetPartElement( firstContainer.model ) : null;
	const classesProp = firstContainer ? getElementClassesProp( firstContainer.id ) : null;

	if ( ! firstContainer || ! readTarget || ! classesProp ) {
		return null;
	}

	return {
		readTarget,
		readStyleId: getElementLocalStyle( firstContainer.id )?.styleId ?? null,
		classesProp,
		elementIds: parts.flatMap( ( part ) => findWidgetPartIds( root, part ) ),
	};
}
