import { type ComponentInstanceProp } from './prop-types/component-instance-prop-type';
import { type ComponentNestingFlags, type PublishedComponent, type UnpublishedComponent } from './types';

export const COMPONENT_TYPE = 'e-component';
export const MENU_ELEMENT_TYPE = 'e-menu';
export const SUBMENU_ELEMENT_TYPE = 'e-menu-submenu';

export type OverrideMap = Record< string, unknown >;

export type ElementLike = {
	elType?: string;
	widgetType?: string;
	settings?: Record< string, unknown >;
	elements?: ElementLike[];
};

export type ComponentNestingResolver = (
	componentId: number | string,
	instanceOverrides: OverrideMap,
	visitedComponents: Set< string >
) => ComponentNestingFlags;

export type ComponentLists = {
	published: PublishedComponent[];
	unpublished: UnpublishedComponent[];
	loadedElements?: Map< number, ElementLike[] >;
};

export function inspectElementTree(
	elements: ( ElementLike | undefined )[],
	resolveComponent: ComponentNestingResolver,
	overrides: OverrideMap = {},
	visitedComponents: Set< string > = new Set()
): ComponentNestingFlags {
	const flags: ComponentNestingFlags = {
		hasMenu: false,
		hasMenuOutsideSubmenus: false,
		hasLink: false,
	};

	walkElementTree( elements, resolveComponent, overrides, visitedComponents, false, flags );

	return flags;
}

export function resolveComponentFlagsFromLists(
	componentId: number | string,
	lists: ComponentLists,
	instanceOverrides: OverrideMap = {},
	visitedComponents: Set< string > = new Set()
): ComponentNestingFlags {
	const key = String( componentId );

	if ( visitedComponents.has( key ) ) {
		return { hasMenu: false, hasMenuOutsideSubmenus: false, hasLink: false };
	}

	const nextVisited = new Set( visitedComponents );
	nextVisited.add( key );

	const resolveNested: ComponentNestingResolver = ( nestedId, nestedOverrides, nestedVisited ) =>
		resolveComponentFlagsFromLists( nestedId, lists, nestedOverrides, nestedVisited );

	const unpublishedMatch = lists.unpublished.find( ( item ) => item.uid === key );

	if ( unpublishedMatch ) {
		return inspectElementTree( unpublishedMatch.elements, resolveNested, instanceOverrides, nextVisited );
	}

	const numericId = typeof componentId === 'number' ? componentId : Number( componentId );
	const cachedElements = Number.isFinite( numericId ) ? lists.loadedElements?.get( numericId ) : undefined;

	if ( cachedElements ) {
		return inspectElementTree( cachedElements, resolveNested, instanceOverrides, nextVisited );
	}

	const publishedMatch = lists.published.find( ( item ) => item.id === numericId || item.uid === key );

	if ( ! publishedMatch ) {
		return {
			hasMenu: false,
			hasMenuOutsideSubmenus: false,
			hasLink: overridesContainLink( instanceOverrides ),
		};
	}

	return {
		hasMenu: !! publishedMatch.hasMenu,
		hasMenuOutsideSubmenus: !! publishedMatch.hasMenuOutsideSubmenus,
		hasLink: !! publishedMatch.hasLink || overridesContainLink( instanceOverrides ),
	};
}

function walkElementTree(
	elements: ( ElementLike | undefined )[],
	resolveComponent: ComponentNestingResolver,
	overrides: OverrideMap,
	visitedComponents: Set< string >,
	inSubmenu: boolean,
	flags: ComponentNestingFlags
): void {
	for ( const element of elements ) {
		if ( ! element ) {
			continue;
		}

		const type = element.widgetType || element.elType || '';

		if ( type === MENU_ELEMENT_TYPE ) {
			flags.hasMenu = true;

			if ( ! inSubmenu ) {
				flags.hasMenuOutsideSubmenus = true;
			}
		}

		if ( ! flags.hasLink && isElementDataAnchored( element, overrides ) ) {
			flags.hasLink = true;
		}

		const instance = extractComponentInstanceFromData( element );

		if ( instance ) {
			const nestedOverrides = resolveInstanceOverrides( instance.componentInstance, overrides );
			const nestedFlags = resolveComponent( instance.componentId, nestedOverrides, visitedComponents );

			if ( nestedFlags.hasMenu ) {
				flags.hasMenu = true;
			}

			if ( ! inSubmenu && nestedFlags.hasMenuOutsideSubmenus ) {
				flags.hasMenuOutsideSubmenus = true;
			}

			if ( nestedFlags.hasLink ) {
				flags.hasLink = true;
			}
		}

		if ( flags.hasMenu && flags.hasMenuOutsideSubmenus && flags.hasLink ) {
			return;
		}

		if ( element.elements?.length ) {
			const nextInSubmenu = inSubmenu || type === SUBMENU_ELEMENT_TYPE;

			walkElementTree( element.elements, resolveComponent, overrides, visitedComponents, nextInSubmenu, flags );
		}

		if ( flags.hasMenu && flags.hasMenuOutsideSubmenus && flags.hasLink ) {
			return;
		}
	}
}

export function extractComponentInstanceFromData(
	element: ElementLike
): { componentId: number | string; componentInstance: ComponentInstanceProp } | null {
	if ( element.widgetType !== COMPONENT_TYPE ) {
		return null;
	}

	const componentInstance = element.settings?.component_instance as ComponentInstanceProp | undefined;
	const componentId = componentInstance?.value?.component_id?.value;

	if ( ! componentInstance || componentId === undefined || componentId === null ) {
		return null;
	}

	return { componentId, componentInstance };
}

export function resolveInstanceOverrides(
	componentInstance: ComponentInstanceProp | undefined,
	parentOverrides: OverrideMap
): OverrideMap {
	const raw = (
		componentInstance?.value as {
			overrides?: { value?: Array< { $$type?: string; value?: Record< string, unknown > } > };
		}
	 )?.overrides?.value;

	if ( ! Array.isArray( raw ) ) {
		return {};
	}

	const resolved: OverrideMap = {};

	for ( const item of raw ) {
		if ( ! item || typeof item !== 'object' || ! item.value || typeof item.value !== 'object' ) {
			continue;
		}

		if ( item.$$type === 'override' ) {
			const key = item.value.override_key;

			if ( typeof key === 'string' && key !== '' ) {
				resolved[ key ] = item.value.override_value ?? null;
			}

			continue;
		}

		if ( item.$$type === 'overridable' ) {
			const outerKey = item.value.override_key;
			const origin = item.value.origin_value as
				| { $$type?: string; value?: { override_key?: string; override_value?: unknown } }
				| undefined;

			if ( origin?.$$type === 'override' && origin.value && typeof origin.value.override_key === 'string' ) {
				const innerKey = origin.value.override_key;

				resolved[ innerKey ] =
					typeof outerKey === 'string' && outerKey in parentOverrides
						? parentOverrides[ outerKey ]
						: origin.value.override_value ?? null;
			}
		}
	}

	return resolved;
}

export function isElementDataAnchored( element: ElementLike, overrides: OverrideMap ): boolean {
	const settings = element.settings;

	if ( ! settings || typeof settings !== 'object' ) {
		return false;
	}

	const link = unwrapOverridable( settings.link, overrides );
	const tag = unwrapOverridable( settings.tag, overrides );

	return hasLinkDestination( link ) || hasAnchorTag( tag );
}

export function overridesContainLink( overrides: OverrideMap ): boolean {
	return Object.values( overrides ).some( ( value ) => hasLinkDestination( value ) || hasAnchorTag( value ) );
}

function unwrapOverridable( prop: unknown, overrides: OverrideMap ): unknown {
	if ( ! prop || typeof prop !== 'object' ) {
		return prop;
	}

	const candidate = prop as { $$type?: string; value?: { override_key?: string; origin_value?: unknown } };

	if ( candidate.$$type !== 'overridable' || ! candidate.value ) {
		return prop;
	}

	const key = candidate.value.override_key;

	if ( typeof key === 'string' && key in overrides ) {
		return overrides[ key ];
	}

	return candidate.value.origin_value ?? null;
}

function hasLinkDestination( link: unknown ): boolean {
	if ( ! link || typeof link !== 'object' ) {
		return false;
	}

	const destination = ( link as { value?: { destination?: unknown } } ).value?.destination;

	if ( destination === null || destination === undefined ) {
		return false;
	}

	const inner =
		typeof destination === 'object' && 'value' in ( destination as Record< string, unknown > )
			? ( destination as { value?: unknown } ).value
			: destination;

	if ( typeof inner === 'string' ) {
		return inner.trim() !== '';
	}

	return Boolean( inner ) || inner === 0;
}

function hasAnchorTag( tag: unknown ): boolean {
	const value =
		tag && typeof tag === 'object' && 'value' in ( tag as Record< string, unknown > )
			? ( tag as { value?: unknown } ).value
			: tag;

	return typeof value === 'string' && value.trim().toLowerCase() === 'a';
}
