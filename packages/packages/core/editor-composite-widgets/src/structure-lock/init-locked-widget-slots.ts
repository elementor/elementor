import {
	type ElementID,
	findChildrenRecursive,
	isContainerStructureLocked,
	WIDGET_MARKER_KEYS,
} from '@elementor/editor-elements';
import { __privateListenTo as listenTo, addLegacyFilter } from '@elementor/editor-v1-adapters';

import { isRegisteredWidgetRoot } from '../closed-structure/find-locking-widget-root';
import { getElementModel, type V1Model } from '../general/find-widget-part';
import { STRUCTURE_COMMAND_EVENTS } from '../general/part-structure-events';

export const NAVIGATOR_CHILDREN_FILTER = 'navigator/element/children';

const ROW_RENDER_EVENT = 'elementor/navigator/element/render';
const ROW_DESTROY_EVENT = 'elementor/navigator/element/destroy';
const REFRESH_CHILDREN_EVENT = 'elementor/navigator/refresh-children';
const ROW_SELECTOR = '.elementor-navigator__element[data-id]';

type RowDetail = {
	id: ElementID;
	item: HTMLElement;
	model: V1Model;
};

type WidgetRow = Omit< RowDetail, 'id' > & { slotIds: string };

const widgetRows = new Map< ElementID, WidgetRow >();

export function initLockedWidgetSlots() {
	addLegacyFilter( NAVIGATOR_CHILDREN_FILTER, resolveLockedWidgetChildren );

	window.addEventListener( ROW_RENDER_EVENT, ( event ) => trackRow( ( event as CustomEvent< RowDetail > ).detail ) );
	window.addEventListener( ROW_DESTROY_EVENT, ( event ) =>
		untrackRow( ( event as CustomEvent< RowDetail > ).detail )
	);

	listenTo( STRUCTURE_COMMAND_EVENTS, refreshRowsWithChangedSlots );

	refreshExistingRows();
}

export function resolveLockedWidgetChildren( children: V1Model[], model: V1Model ): V1Model[] {
	return isLockedWidget( model ) ? findSlotModels( model ) : children;
}

function isLockedWidget( model: V1Model ): boolean {
	return isContainerStructureLocked( { model } ) && isRegisteredWidgetRoot( { model } );
}

function findSlotModels( root: V1Model ): V1Model[] {
	return findChildrenRecursive( root, isSlot, ( model ) => ! isSlot( model ) ).map( ( { model } ) => model );
}

function isSlot( model: V1Model ): boolean {
	return true === model.get( WIDGET_MARKER_KEYS.slot ) && !! model.get( WIDGET_MARKER_KEYS.part );
}

function getSlotIds( root: V1Model ): string {
	return findSlotModels( root )
		.map( ( model ) => model.get( 'id' ) )
		.join();
}

function trackRow( { id, item, model }: RowDetail ) {
	if ( isRegisteredWidgetRoot( { model } ) ) {
		widgetRows.set( id, { item, model, slotIds: getSlotIds( model ) } );
	}
}

// A row can be rebuilt before the old view is destroyed, so only the row that is tracked may be removed.
function untrackRow( { id, item }: RowDetail ) {
	if ( widgetRows.get( id )?.item === item ) {
		widgetRows.delete( id );
	}
}

// A slot can sit below hidden parts, where adding or removing it doesn't reach the widget's row.
function refreshRowsWithChangedSlots() {
	// Refreshing a row updates the map, so it iterates over a copy.
	[ ...widgetRows ].forEach( ( [ id, { model, slotIds } ] ) => {
		if ( isLockedWidget( model ) && getSlotIds( model ) !== slotIds ) {
			refreshRow( id );
		}
	} );
}

// The navigator can render rows before this package loads, without the filter and the render event above.
function refreshExistingRows() {
	document.querySelectorAll< HTMLElement >( ROW_SELECTOR ).forEach( ( { dataset } ) => {
		const model = dataset.id ? getElementModel( dataset.id ) : null;

		if ( dataset.id && model && isRegisteredWidgetRoot( { model } ) ) {
			refreshRow( dataset.id );
		}
	} );
}

function refreshRow( elementId: ElementID ) {
	window.dispatchEvent( new CustomEvent( REFRESH_CHILDREN_EVENT, { detail: { elementId } } ) );
}
