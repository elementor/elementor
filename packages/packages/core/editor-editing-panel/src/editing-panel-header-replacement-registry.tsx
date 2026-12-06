import { type ComponentType } from 'react';
import { type Element, type ElementType } from '@elementor/editor-elements';

type EditingPanelHeaderReplacement = {
	condition: ( element: Element, elementType: ElementType ) => boolean;
	component: ComponentType;

	// ordered from lowest to highest
	priority: number;
};

const registry = new Map< string, EditingPanelHeaderReplacement >();

const DEFAULT_PRIORITY = 10;

export const registerEditingPanelHeaderReplacement = ( {
	id,
	priority = DEFAULT_PRIORITY,
	...props
}: Omit< EditingPanelHeaderReplacement, 'priority' > & { id: string; priority?: number } ) => {
	registry.set( id, { ...props, priority } );
};

export const getEditingPanelHeaderReplacement = (
	element: Element,
	elementType: ElementType
): EditingPanelHeaderReplacement | null =>
	Array.from( registry.values() )
		.filter( ( { condition } ) => condition( element, elementType ) )
		.sort( ( a, b ) => a.priority - b.priority )?.[ 0 ] ?? null;
