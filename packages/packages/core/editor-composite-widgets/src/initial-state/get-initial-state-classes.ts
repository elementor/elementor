import {
	type ElementID,
	getContainer,
	getContainerPart,
	getContainerWidgetMarker,
	type V1Element,
} from '@elementor/editor-elements';
import { numberPropTypeUtil } from '@elementor/editor-props';

import { findOwnerWidgetRoot } from '../closed-structure/find-locking-widget-root';
import { findWidgetPartIds } from '../general/find-widget-part';
import { getLeader, getRepeaters } from '../general/general-fields';
import { getCompositeWidgetDefinition } from '../sync/get-composite-widget-definition';
import { type CompositeWidgetDefinition, type CompositeWidgetInitialState } from '../types';
import { getPreviewItemId } from './preview-item';

const FIRST_POSITION = 1;

// Same rule as the PHP `Initial_States`, except that the item previewed in the panel replaces the setting, and that
// a dynamic value shows the setting's default, since only the server resolves it before the first paint.
export function getInitialStateClasses( elementId: ElementID ): string[] {
	const item = findItemWithInitialState( elementId );

	if ( ! item ) {
		return [];
	}

	return item.initialStates
		.filter( ( initialState ) => elementId === getItemIdInState( item.root, item.definition, initialState ) )
		.map( ( { state } ) => state );
}

export function getInitialStateOwnerId( elementId: ElementID ): ElementID | null {
	return findItemWithInitialState( elementId )?.root.id ?? null;
}

function findItemWithInitialState( elementId: ElementID ) {
	const container = getContainer( elementId );
	const part = getContainerPart( container );
	const root = container && part ? findOwnerWidgetRoot( container ) : null;
	const marker = getContainerWidgetMarker( root );
	const definition = marker ? getCompositeWidgetDefinition( marker.id ) : null;
	const initialStates = definition?.initial_states?.filter( ( initialState ) => initialState.part === part ) ?? [];

	return root && definition && initialStates.length ? { root, definition, initialStates } : null;
}

function getItemIdInState(
	root: V1Element,
	definition: CompositeWidgetDefinition,
	{ part, setting }: CompositeWidgetInitialState
): string | undefined {
	const itemIds = findWidgetPartIds( root, part );
	const previewItemId = getPreviewItemId( root.id );

	const previewedId = previewItemId ? getPairedItemId( root, definition, previewItemId, part ) : undefined;

	if ( previewedId ) {
		return previewedId;
	}

	const position = Math.trunc( getSettingValue( root, definition, setting ) ?? FIRST_POSITION );
	const nearestPosition = Math.max( FIRST_POSITION, Math.min( position, itemIds.length ) );

	return itemIds[ nearestPosition - FIRST_POSITION ];
}

// The previewed item itself, or the item at its position in a repeater linked to its own.
function getPairedItemId(
	root: V1Element,
	definition: CompositeWidgetDefinition,
	previewItemId: ElementID,
	part: string
): ElementID | undefined {
	const itemIds = findWidgetPartIds( root, part );

	if ( itemIds.includes( previewItemId ) ) {
		return previewItemId;
	}

	const repeaters = getRepeaters( definition );
	const repeater = repeaters.find( ( { item } ) => item === part );
	const leader = repeater ? getLeader( definition, repeater ) : null;
	const positions = repeaters
		.filter( ( candidate ) => getLeader( definition, candidate ) === leader )
		.map( ( { item } ) => findWidgetPartIds( root, item ).indexOf( previewItemId ) );

	return itemIds[ Math.max( ...positions ) ];
}

function getSettingValue( root: V1Element, definition: CompositeWidgetDefinition, setting: string ): number | null {
	return (
		numberPropTypeUtil.extract( getContainerWidgetMarker( root )?.config?.[ setting ] ) ??
		numberPropTypeUtil.extract( definition.settings?.schema[ setting ]?.default )
	);
}
