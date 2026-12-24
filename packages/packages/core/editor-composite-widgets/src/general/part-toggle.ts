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
	updateElementSettings,
	type V1Element,
	type V1ElementData,
} from '@elementor/editor-elements';
import { type Props } from '@elementor/editor-props';

import { findOwnerWidgetRoot } from '../closed-structure/find-locking-widget-root';
import { WIDGET_STRUCTURE_ORIGIN } from '../closed-structure/widget-structure-origin';
import { useThrottledListenTo } from '../hooks/use-throttled-listen-to';
import { preparePartForInsert } from '../prepare-widget-template-for-insert';
import { getCompositeWidgetDefinition } from '../sync/get-composite-widget-definition';
import { type CompositeWidgetDefinition } from '../types';
import { findWidgetPartModels, findWidgetParts, getElementModel } from './find-widget-part';
import { isRemovablePart } from './general-fields';
import { PART_STRUCTURE_EVENTS } from './part-structure-events';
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
	const scope = getElementModel( parentId );

	return null !== scope && findWidgetPartModels( scope, part ).length > 0;
}

// Settings laid over those of the parts in a shown part's subtree (the part itself included), by part name:
// e.g. the image picked from the hidden row of a part nested in the removable one.
export type PartSettings = Record< string, Props >;

export function setPartEnabled( parentId: ElementID, part: string, enabled: boolean, settings?: PartSettings ): void {
	const context = resolvePartContext( parentId, part );

	if ( ! context || ! isRemovablePart( context.definition, part ) ) {
		return;
	}

	if ( enabled ) {
		enablePart( context, part, settings );

		return;
	}

	disablePart( context, part );
}

// The settings `targetPart` (a part in the subtree of the hidden `part`, or that part itself) comes back with:
// from the snapshot taken when the part was hidden in this session, else from the template.
export function getHiddenPartSettings( parentId: ElementID, part: string, targetPart: string = part ): Props | null {
	const context = resolvePartContext( parentId, part );

	if ( ! context ) {
		return null;
	}

	const [ parent ] = context.targetParents;
	const stashed = parent ? widgetPartsStash.get( parent.id, part ) : null;
	const node = findNodeByPart( stashed ?? context.location.partNode, targetPart );

	return node ? ( ( node.settings ?? {} ) as Props ) : null;
}

// Writes settings to every live element of a shown part, in the scope `isPartEnabled` reads.
export function updatePartSettings( parentId: ElementID, part: string, props: Props ): void {
	const scope = getElementModel( parentId );

	if ( ! scope ) {
		return;
	}

	findWidgetPartModels( scope, part ).forEach( ( model ) =>
		updateElementSettings( { id: model.get( 'id' ), props, withHistory: false } )
	);
}

export function usePartEnabled( parentId: ElementID, part: string | null ): boolean {
	return useThrottledListenTo(
		PART_STRUCTURE_EVENTS,
		() => null !== part && isPartEnabled( parentId, part ),
		[ parentId, part ],
		{ enabled: null !== part }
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

function enablePart(
	{ root, location, targetParents }: ResolvedPartContext,
	part: string,
	settings?: PartSettings
): void {
	const templateChildren = location.parentNode.elements ?? [];
	const elementsToCreate: CreateElementParams[] = targetParents
		.filter( ( parent ) => ! findDirectChildPart( parent, part ) )
		.map( ( parent ) => {
			const stashed = widgetPartsStash.get( parent.id, part );
			const template = stashed ?? preparePartForInsert( location.partNode );
			const model = (
				settings ? withPartSettings( template, settings ) : template
			) as CreateElementParams[ 'model' ];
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

type PartNode = Pick< V1ElementData, 'part' | 'settings' > & { elements?: PartNode[] };

function findNodeByPart< T extends PartNode >( node: T, part: string ): T | null {
	if ( node.part === part ) {
		return node;
	}

	for ( const child of node.elements ?? [] ) {
		const match = findNodeByPart( child as T, part );

		if ( match ) {
			return match;
		}
	}

	return null;
}

function withPartSettings( model: V1ElementData, settings: PartSettings ): V1ElementData {
	const own = model.part ? settings[ model.part ] : undefined;

	return {
		...model,
		...( own && { settings: { ...( model.settings as Props | undefined ), ...own } } ),
		elements: ( model.elements ?? [] ).map( ( child ) => withPartSettings( child, settings ) ),
	};
}

function findDirectChildPart( parent: V1Element, part: string ): V1Element | null {
	return ( parent.children ?? [] ).find( ( child ) => getContainerPart( child ) === part ) ?? null;
}
