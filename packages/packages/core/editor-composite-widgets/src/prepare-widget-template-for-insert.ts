import { cloneElementTree, type V1ElementData, type V1ElementModelProps } from '@elementor/editor-elements';

import { type CompositeWidgetDefinition } from './types';
import { getDefaultPresetValues, PRESETS_VALUES_KEY } from './widget-styles/preset-values';

type DefinitionForInsert = Pick< CompositeWidgetDefinition, 'id' | 'version' | 'template' | 'style' >;

export function prepareWidgetTemplateForInsert( definition: DefinitionForInsert ): V1ElementData {
	const { id, version, template } = definition;
	const root = cloneElementTree( structuredClone( template ) as Partial< V1ElementModelProps > ) as V1ElementData;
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

function lockPartsRecursive( element: V1ElementData ): V1ElementData {
	return {
		...element,
		...( element.part && { isLocked: true } ),
		elements: ( element.elements ?? [] ).map( lockPartsRecursive ),
	};
}
