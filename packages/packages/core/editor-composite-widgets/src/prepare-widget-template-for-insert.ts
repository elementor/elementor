import { cloneElementTree, type V1ElementData, type V1ElementModelProps } from '@elementor/editor-elements';
import { regenerateInteractionIds } from '@elementor/editor-interactions';

import { type CompositeWidgetDefinition, type CompositeWidgetTemplateNode } from './types';
import { getDefaultPresetValues, PRESETS_VALUES_KEY } from './widget-styles/preset-values';

type DefinitionForInsert = Pick< CompositeWidgetDefinition, 'id' | 'version' | 'template' | 'style' >;

export function prepareWidgetTemplateForInsert( definition: DefinitionForInsert ): V1ElementData {
	const { id, version, template } = definition;
	const root = cloneTemplateNode( template );
	const presets = getDefaultPresetValues( definition );

	return {
		...root,
		elements: ( root.elements ?? [] ).map( lockPartsRecursive ),
		widget: {
			id,
			version,
			...( Object.keys( presets ).length && { values: { [ PRESETS_VALUES_KEY ]: presets } } ),
		},
	};
}

export function prepareRepeaterItemForInsert( prototype: CompositeWidgetTemplateNode ): V1ElementData {
	return lockPartsRecursive( cloneTemplateNode( prototype ) );
}

function cloneTemplateNode( node: CompositeWidgetTemplateNode ): V1ElementData {
	const clone = cloneElementTree( structuredClone( node ) as Partial< V1ElementModelProps > ) as V1ElementData;

	return withOwnInteractionIdsRecursive( clone );
}

function withOwnInteractionIdsRecursive( element: V1ElementData ): V1ElementData {
	const { interactions } = element;

	return {
		...element,
		...( interactions &&
			typeof interactions === 'object' && { interactions: regenerateInteractionIds( interactions ) } ),
		elements: ( element.elements ?? [] ).map( withOwnInteractionIdsRecursive ),
	};
}

function lockPartsRecursive( element: V1ElementData ): V1ElementData {
	return {
		...element,
		...( element.part && { isLocked: true } ),
		elements: ( element.elements ?? [] ).map( lockPartsRecursive ),
	};
}
