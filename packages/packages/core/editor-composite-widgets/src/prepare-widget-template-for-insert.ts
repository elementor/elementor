import {
	cloneElementTree,
	STRUCTURE_LOCKED_KEY,
	type V1ElementData,
	type V1ElementModelProps,
} from '@elementor/editor-elements';

import { withOwnInteractionIds } from './interactions/with-own-interaction-ids';
import { type CompositeWidgetDefinition, type CompositeWidgetTemplateNode } from './types';
import { getDefaultPresetValues, PRESETS_VALUES_KEY } from './widget-styles/preset-values';

type DefinitionForInsert = Pick< CompositeWidgetDefinition, 'id' | 'version' | 'template' | 'style' >;

type EditorSettings = NonNullable< V1ElementData[ 'editor_settings' ] >;

export function prepareWidgetTemplateForInsert( definition: DefinitionForInsert ): V1ElementData {
	const { id, version, template } = definition;
	const root = cloneTemplateNode( template );
	const presets = getDefaultPresetValues( definition );

	return {
		...root,
		[ STRUCTURE_LOCKED_KEY ]: true,
		elements: ( root.elements ?? [] ).map( lockPartsRecursive ),
		widget: {
			id,
			version,
			...( Object.keys( presets ).length && { values: { [ PRESETS_VALUES_KEY ]: presets } } ),
		},
	};
}

export function preparePartForInsert( node: CompositeWidgetTemplateNode ): V1ElementData {
	return lockPartsRecursive( cloneTemplateNode( node ) );
}

export function prepareRepeaterItemForInsert( prototype: CompositeWidgetTemplateNode ): V1ElementData {
	return preparePartForInsert( prototype );
}

function cloneTemplateNode( node: CompositeWidgetTemplateNode ): V1ElementData {
	const clone = cloneElementTree( structuredClone( node ) as Partial< V1ElementModelProps > ) as V1ElementData;

	return withOwnInteractionIds( clone );
}

function lockPartsRecursive( element: V1ElementData ): V1ElementData {
	return {
		...element,
		...( element.part && { isLocked: true } ),
		...( element.slot && element.editor_settings && { editor_settings: withoutTitle( element.editor_settings ) } ),
		elements: ( element.elements ?? [] ).map( lockPartsRecursive ),
	};
}

function withoutTitle( editorSettings: EditorSettings ): EditorSettings {
	const { title: _title, ...rest } = editorSettings;

	return rest;
}
