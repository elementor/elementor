import {
	type CompositeWidgetDefinition,
	type CompositeWidgetRepeater,
	type CompositeWidgetTemplateNode,
} from '../types';

export function getRepeaterPrototype(
	definition: CompositeWidgetDefinition,
	repeater: CompositeWidgetRepeater
): CompositeWidgetTemplateNode | null {
	if ( repeater.prototype ) {
		return repeater.prototype;
	}

	const container = findTemplatePart( definition.template, repeater.container );

	return container?.elements?.find( ( child ) => child.part === repeater.item ) ?? null;
}

function findTemplatePart( node: CompositeWidgetTemplateNode, part: string ): CompositeWidgetTemplateNode | null {
	if ( node.part === part ) {
		return node;
	}

	if ( node.slot ) {
		return null;
	}

	for ( const child of node.elements ?? [] ) {
		const found = findTemplatePart( child, part );

		if ( found ) {
			return found;
		}
	}

	return null;
}
