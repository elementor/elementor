import {
	createChildrenStash,
	type CreateElementParams,
	createElements,
	type ElementID,
	getContainer,
	getContainerPart,
	getContainerWidgetMarker,
	getElementLabel,
	removeElements,
	type V1Element,
	type V1ElementData,
} from '@elementor/editor-elements';
import { __privateUseListenTo as useListenTo, commandEndEvent } from '@elementor/editor-v1-adapters';

import { findOwnerWidgetRoot } from '../closed-structure/find-locking-widget-root';
import { WIDGET_STRUCTURE_ORIGIN } from '../closed-structure/widget-structure-origin';
import { preparePartForInsert } from '../prepare-widget-template-for-insert';
import { getCompositeWidgetDefinition } from '../sync/get-composite-widget-definition';
import { type CompositeWidgetDefinition } from '../types';
import { findWidgetParts } from './find-widget-part';
import { isRemovablePart } from './general-fields';
import { findPartInDefinition, type PartTemplateLocation, resolvePartInsertIndex } from './part-template';

const WIDGET_PARTS_STASH_SEGMENT = 'widget-parts';

const widgetPartsStash = createChildrenStash( WIDGET_PARTS_STASH_SEGMENT );

type ResolvedPartContext = {
	root: V1Element;
	definition: CompositeWidgetDefinition;
	location: PartTemplateLocation;
	targetParents: V1Element[];
};

export function isPartEnabled( parentId: ElementID, part: string ): boolean {
	const context = resolvePartContext( parentId, part );

	if ( ! context ) {
		return false;
	}

	return context.targetParents.some( ( parent ) => Boolean( findDirectChildPart( parent, part ) ) );
}

export function setPartEnabled( parentId: ElementID, part: string, enabled: boolean ): void {
	const context = resolvePartContext( parentId, part );

	if ( ! context || ! isRemovablePart( context.definition, part ) ) {
		return;
	}

	if ( enabled ) {
		enablePart( context, part );

		return;
	}

	disablePart( context, part );
}

export function usePartEnabled( parentId: ElementID, part: string ): boolean {
	return useListenTo(
		[
			commandEndEvent( 'document/elements/create' ),
			commandEndEvent( 'document/elements/delete' ),
			commandEndEvent( 'document/elements/duplicate' ),
			commandEndEvent( 'document/elements/move' ),
			commandEndEvent( 'document/history/undo' ),
			commandEndEvent( 'document/history/redo' ),
		],
		() => isPartEnabled( parentId, part ),
		[ parentId, part ]
	);
}

function disablePart( { root, targetParents }: ResolvedPartContext, part: string ): void {
	const targets = targetParents
		.map( ( parent ) => {
			const child = findDirectChildPart( parent, part );

			return child ? { parent, child } : null;
		} )
		.filter( ( entry ): entry is { parent: V1Element; child: V1Element } => null !== entry );

	if ( ! targets.length ) {
		return;
	}

	targets.forEach( ( { parent, child } ) => {
		widgetPartsStash.save( parent.id, part, child.model.toJSON() as unknown as V1ElementData );
	} );

	removeElements( {
		title: getElementLabel( root.id ),
		origin: WIDGET_STRUCTURE_ORIGIN,
		elementIds: targets.map( ( { child } ) => child.id ),
	} );
}

function enablePart( { root, location, targetParents }: ResolvedPartContext, part: string ): void {
	const templateChildren = location.parentNode.elements ?? [];
	const elementsToCreate: CreateElementParams[] = targetParents
		.filter( ( parent ) => ! findDirectChildPart( parent, part ) )
		.map( ( parent ) => {
			const stashed = widgetPartsStash.get( parent.id, part );
			const model = ( stashed ?? preparePartForInsert( location.partNode ) ) as CreateElementParams[ 'model' ];
			const at = resolvePartInsertIndex( templateChildren, location.partIndex, parent.children ?? [] );

			return {
				container: parent,
				model,
				options: { at },
			};
		} );

	if ( ! elementsToCreate.length ) {
		return;
	}

	createElements( {
		title: getElementLabel( root.id ),
		origin: WIDGET_STRUCTURE_ORIGIN,
		elements: elementsToCreate,
	} );
}

function resolvePartContext( parentId: ElementID, part: string ): ResolvedPartContext | null {
	const scope = getContainer( parentId );
	const root = scope ? findOwnerWidgetRoot( scope ) : null;
	const marker = root ? getContainerWidgetMarker( root ) : null;
	const definition = marker ? getCompositeWidgetDefinition( marker.id ) : null;

	if ( ! scope || ! root || ! definition ) {
		return null;
	}

	const location = findPartInDefinition( definition, part );

	if ( ! location?.parentNode.part ) {
		return null;
	}

	const targetParents = findWidgetParts( root, location.parentNode.part, scope );

	return { root, definition, location, targetParents };
}

function findDirectChildPart( parent: V1Element, part: string ): V1Element | null {
	return ( parent.children ?? [] ).find( ( child ) => getContainerPart( child ) === part ) ?? null;
}
