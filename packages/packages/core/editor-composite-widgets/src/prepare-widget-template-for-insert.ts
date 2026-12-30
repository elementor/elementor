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
		elements: withoutRemovedParts( root.elements ).map( lockPartsRecursive ),
		widget: {
			id,
			version,
			...( Object.keys( presets ).length && { values: { [ PRESETS_VALUES_KEY ]: presets } } ),
		},
	};
}

// A removed part is added on its own, by its field: only the parts below it are left out.
export function preparePartForInsert( { removed: _removed, ...node }: CompositeWidgetTemplateNode ): V1ElementData {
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
		elements: ( element.slot ? element.elements ?? [] : withoutRemovedParts( element.elements ) ).map(
			lockPartsRecursive
		),
	};
}

// The template keeps removed parts so their field can add them back; new widgets start without them.
function withoutRemovedParts( elements: V1ElementData[] = [] ): V1ElementData[] {
	return elements.filter( ( element ) => ! ( element as CompositeWidgetTemplateNode ).removed );
}

function withoutTitle( editorSettings: EditorSettings ): EditorSettings {
	const { title: _title, ...rest } = editorSettings;

	return rest;
}
