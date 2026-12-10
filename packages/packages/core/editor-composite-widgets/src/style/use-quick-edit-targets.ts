import { useEffect, useState } from 'react';
import { getElementClassesProp, getElementLocalStyle } from '@elementor/editor-editing-panel';
import { type ElementID, getContainer, styleRerenderEvents } from '@elementor/editor-elements';
import { type StyleDefinitionID } from '@elementor/editor-styles';
import { __privateListenTo as listenTo, commandEndEvent } from '@elementor/editor-v1-adapters';
import { throttleToFrame } from '@elementor/utils';

import { findWidgetPart, findWidgetPartIds } from '../general/find-widget-part';
import { toWidgetPartElement, type WidgetPartElement } from '../general/use-widget-part-elements';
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

// A style change fires one event per re-rendered element, so the targets are resolved once per frame for all quick edits.
export function useQuickEditTargets(
	rootId: ElementID,
	quickEdits: CompositeWidgetQuickEdit[]
): QuickEditTargetsByField {
	const [ targets, setTargets ] = useState( () => getQuickEditTargetsByField( rootId, quickEdits ) );

	useEffect( () => {
		const update = () => setTargets( getQuickEditTargetsByField( rootId, quickEdits ) );
		const scheduleUpdate = throttleToFrame( update );

		update();

		const unsubscribe = quickEdits.length ? listenTo( QUICK_EDIT_TARGETS_EVENTS, () => scheduleUpdate() ) : null;

		return () => {
			scheduleUpdate.cancel();
			unsubscribe?.();
		};
	}, [ rootId, quickEdits ] );

	return targets;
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
	const readTarget = firstContainer ? toWidgetPartElement( firstContainer ) : null;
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
