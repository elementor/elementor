import { getV1CurrentDocument } from '@elementor/editor-documents';
import {
	getAnchoredAncestorId,
	isElementAnchored,
	type V1Element,
	type V1ElementData,
} from '@elementor/editor-elements';
import { type NotificationData, notify } from '@elementor/editor-notifications';
import { blockCommand, registerDataHook } from '@elementor/editor-v1-adapters';
import { __getState as getState } from '@elementor/store';
import { type ButtonProps } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import {
	COMPONENT_TYPE,
	type ElementLike,
	extractComponentInstanceFromData,
	inspectElementTree,
	isElementDataAnchored,
	MENU_ELEMENT_TYPE,
	type OverrideMap,
	resolveComponentFlagsFromLists,
	resolveInstanceOverrides,
	SUBMENU_ELEMENT_TYPE,
} from './inspect-component-nesting';
import { type ComponentInstanceProp } from './prop-types/component-instance-prop-type';
import { componentsActions } from './store/dispatchers';
import { type ComponentsSlice, selectData, selectUnpublishedComponents } from './store/store';
import { type ComponentNestingFlags, type ExtendedWindow } from './types';

const COMPONENT_DOCUMENT_TYPE = 'elementor_component';

const LEARN_MORE_ACTION_PROPS: Partial< ButtonProps > = {
	href: 'https://go.elementor.com/element-link-inside-link-infotip',
	target: '_blank',
	color: 'inherit',
	variant: 'text',
	sx: {
		marginInlineStart: '20px',
	},
	children: __( 'Learn more', 'elementor' ),
};

const MENU_IN_LINK_NOTIFICATION: NotificationData = {
	type: 'default',
	message: __(
		"A Menu can't be placed inside a link. Remove the link from the parent container first.",
		'elementor'
	),
	id: 'menu-in-link-blocked',
	additionalActionProps: [ LEARN_MORE_ACTION_PROPS ],
};

const MENU_IN_MENU_NOTIFICATION: NotificationData = {
	type: 'default',
	message: __( "A Menu can't be placed inside another Menu.", 'elementor' ),
	id: 'menu-in-menu-blocked',
};

const LINK_IN_LINK_NOTIFICATIONS = {
	create: {
		type: 'default',
		message: __( 'To add a link to this element, first remove the link from its parent container.', 'elementor' ),
		id: 'create-in-link-blocked',
		additionalActionProps: [ LEARN_MORE_ACTION_PROPS ],
	},
	move: {
		type: 'default',
		message: __( "To drag a link to this element, first remove the link from it's parent container.", 'elementor' ),
		id: 'move-in-link-blocked',
		additionalActionProps: [ LEARN_MORE_ACTION_PROPS ],
	},
	paste: {
		type: 'default',
		message: __(
			"To paste a link to this element, first remove the link from it's parent container.",
			'elementor'
		),
		id: 'paste-in-link-blocked',
		additionalActionProps: [ LEARN_MORE_ACTION_PROPS ],
	},
} as const satisfies Record< 'create' | 'move' | 'paste', NotificationData >;

type CreateArgs = {
	container?: V1Element;
	containers?: V1Element[];
	model?: ElementLike;
};

type MoveArgs = {
	containers?: V1Element[];
	container?: V1Element;
	target?: V1Element;
};

type PasteArgs = {
	containers?: V1Element[];
	container?: V1Element;
	storageType?: string;
};

type StorageContent = {
	clipboard?: {
		elements?: ElementLike[];
	};
};

type SourceAction = 'create' | 'move' | 'paste';

type SourceComponentSummary = ComponentNestingFlags & {
	hasLinkedMenuConflict: boolean;
	hasLinkedLinkConflict: boolean;
};

const loadedComponentElements = new Map< number, V1ElementData[] >();

export function resetLoadedComponentElements(): void {
	loadedComponentElements.clear();
}

export function syncComponentNestingFlags( componentId: number, elements: V1ElementData[] ): void {
	loadedComponentElements.set( componentId, elements );

	const flags = inspectElementTreeForNesting( elements, {}, new Set( [ String( componentId ) ] ) );
	componentsActions.setNestingFlags( componentId, flags );
}

export function initComponentLinkNestingPrevention(): void {
	blockCommand( {
		command: 'document/elements/create',
		condition: blockComponentLinkCreate,
	} );

	blockCommand( {
		command: 'document/elements/move',
		condition: blockComponentLinkMove,
	} );

	blockCommand( {
		command: 'document/elements/paste',
		condition: blockComponentLinkPaste,
	} );

	const syncCurrentComponentDocument = () => {
		const doc = getV1CurrentDocument();

		if ( ! doc || doc.config?.type !== COMPONENT_DOCUMENT_TYPE || ! doc.id ) {
			return;
		}

		const containerWithModel = doc.container as unknown as {
			model?: { get?: ( key: string ) => { toJSON?: () => V1ElementData[] } | undefined };
		};
		const elements = containerWithModel?.model?.get?.( 'elements' )?.toJSON?.();

		if ( Array.isArray( elements ) ) {
			syncComponentNestingFlags( Number( doc.id ), elements );
		}
	};

	registerDataHook( 'after', 'document/save/auto', syncCurrentComponentDocument );
	registerDataHook( 'after', 'document/save/save', syncCurrentComponentDocument );
}

export function inspectElementTreeForNesting(
	elements: ( ElementLike | undefined )[],
	overrides: OverrideMap = {},
	visitedComponents: Set< string > = new Set()
): ComponentNestingFlags {
	return inspectElementTree( elements, resolveComponentNestingFlags, overrides, visitedComponents );
}

export function resolveComponentNestingFlags(
	componentId: number | string,
	instanceOverrides: OverrideMap = {},
	visitedComponents: Set< string > = new Set()
): ComponentNestingFlags {
	const state = getState() as ComponentsSlice | undefined;
	const unpublished = state?.components ? selectUnpublishedComponents( state ) : [];
	const published = state?.components ? selectData( state ) : [];

	return resolveComponentFlagsFromLists(
		componentId,
		{
			published,
			unpublished,
			loadedElements: loadedComponentElements,
		},
		instanceOverrides,
		visitedComponents
	);
}

function blockComponentLinkCreate( args: CreateArgs ): boolean {
	const summary = summarizeElementsData( [ args.model ] );

	return blockIfComponentConflict( summary, args.containers ?? [ args.container ], 'create' );
}

function blockComponentLinkMove( args: MoveArgs ): boolean {
	const containers = args.containers ?? [ args.container ];
	const summary = summarizeContainers( containers );

	return blockIfComponentConflict( summary, [ args.target ], 'move' );
}

function blockComponentLinkPaste( args: PasteArgs ): boolean {
	if ( args.storageType !== 'localstorage' ) {
		return false;
	}

	const data = (
		window as unknown as ExtendedWindow & { elementorCommon?: { storage?: { get: () => StorageContent } } }
	 )?.elementorCommon?.storage?.get();

	if ( ! data?.clipboard?.elements?.length ) {
		return false;
	}

	const summary = summarizeElementsData( data.clipboard.elements );

	return blockIfComponentConflict( summary, args.containers ?? [ args.container ], 'paste' );
}

function summarizeElementsData( elements: ( ElementLike | undefined )[] ): SourceComponentSummary {
	const summary: SourceComponentSummary = {
		hasMenu: false,
		hasMenuOutsideSubmenus: false,
		hasLink: false,
		hasLinkedMenuConflict: false,
		hasLinkedLinkConflict: false,
	};

	const walk = ( nodes: ( ElementLike | undefined )[], inSubmenu: boolean, underLink: boolean ) => {
		for ( const node of nodes ) {
			if ( ! node ) {
				continue;
			}

			const type = node.widgetType || node.elType || '';
			const isLinked = underLink || isElementDataAnchored( node, {} );
			const instance = extractComponentInstanceFromData( node );

			if ( instance ) {
				const overrides = resolveInstanceOverrides( instance.componentInstance, {} );
				const flags = resolveComponentNestingFlags( instance.componentId, overrides );

				if ( flags.hasMenu ) {
					summary.hasMenu = true;

					if ( underLink ) {
						summary.hasLinkedMenuConflict = true;
					}
				}

				if ( ! inSubmenu && flags.hasMenuOutsideSubmenus ) {
					summary.hasMenuOutsideSubmenus = true;
				}

				if ( flags.hasLink ) {
					summary.hasLink = true;

					if ( underLink ) {
						summary.hasLinkedLinkConflict = true;
					}
				}
			}

			if ( node.elements?.length ) {
				walk( node.elements, inSubmenu || type === SUBMENU_ELEMENT_TYPE, isLinked );
			}
		}
	};

	walk( elements, false, false );

	return summary;
}

function summarizeContainers( containers: ( V1Element | undefined )[] ): SourceComponentSummary {
	const summary: SourceComponentSummary = {
		hasMenu: false,
		hasMenuOutsideSubmenus: false,
		hasLink: false,
		hasLinkedMenuConflict: false,
		hasLinkedLinkConflict: false,
	};

	const walk = ( container: V1Element | undefined, inSubmenu: boolean ) => {
		if ( ! container ) {
			return;
		}

		const type = getContainerType( container );
		const instance = extractComponentInstanceFromContainer( container );

		if ( instance ) {
			const overrides = resolveInstanceOverrides( instance.componentInstance, {} );
			const flags = resolveComponentNestingFlags( instance.componentId, overrides );

			if ( flags.hasMenu ) {
				summary.hasMenu = true;
			}

			if ( ! inSubmenu && flags.hasMenuOutsideSubmenus ) {
				summary.hasMenuOutsideSubmenus = true;
			}

			if ( flags.hasLink ) {
				summary.hasLink = true;
			}
		}

		const nextInSubmenu = inSubmenu || type === SUBMENU_ELEMENT_TYPE;

		for ( const child of container.children ?? [] ) {
			walk( child, nextInSubmenu );
		}
	};

	for ( const container of containers ) {
		walk( container, false );
	}

	return summary;
}

function blockIfComponentConflict(
	summary: SourceComponentSummary,
	targets: ( V1Element | undefined )[],
	action: SourceAction
): boolean {
	const targetInLink = targets.some( isTargetInsideLink );

	if ( summary.hasLinkedMenuConflict || ( summary.hasMenu && targetInLink ) ) {
		notify( MENU_IN_LINK_NOTIFICATION );

		return true;
	}

	if ( summary.hasMenuOutsideSubmenus && targets.some( isTargetInsideMenu ) ) {
		notify( MENU_IN_MENU_NOTIFICATION );

		return true;
	}

	if ( summary.hasLinkedLinkConflict || ( summary.hasLink && targetInLink ) ) {
		notify( LINK_IN_LINK_NOTIFICATIONS[ action ] );

		return true;
	}

	return false;
}

function isTargetInsideLink( target?: V1Element ): boolean {
	return target?.id ? isElementAnchored( target.id ) || !! getAnchoredAncestorId( target.id ) : false;
}

function isTargetInsideMenu( target?: V1Element ): boolean {
	let current = target;

	while ( current ) {
		const type = getContainerType( current );

		if ( type === SUBMENU_ELEMENT_TYPE ) {
			return false;
		}

		if ( type === MENU_ELEMENT_TYPE ) {
			return true;
		}

		current = current.parent;
	}

	return false;
}

function getContainerType( container: V1Element ): string {
	return ( container.model?.get?.( 'widgetType' ) || container.model?.get?.( 'elType' ) || '' ) as string;
}

function extractComponentInstanceFromContainer(
	container: V1Element
): { componentId: number | string; componentInstance: ComponentInstanceProp } | null {
	if ( container.model?.get?.( 'widgetType' ) !== COMPONENT_TYPE ) {
		return null;
	}

	const settings = ( container.settings ?? container.model?.get?.( 'settings' ) ) as
		| { get?: ( key: string ) => unknown }
		| undefined;
	const componentInstance = settings?.get?.( 'component_instance' ) as ComponentInstanceProp | undefined;
	const componentId = componentInstance?.value?.component_id?.value;

	if ( ! componentInstance || componentId === undefined || componentId === null ) {
		return null;
	}

	return { componentId, componentInstance };
}
