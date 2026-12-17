import {
	type CompositeWidgetDefinition,
	type CompositeWidgetPreset,
	type CompositeWidgetQuickEdit,
	type CompositeWidgetStyleField,
	type CompositeWidgetStyleSection,
} from '../types';

type DefinitionStyle = Pick< CompositeWidgetDefinition, 'style' >;

const NO_SECTIONS: CompositeWidgetStyleSection[] = [];

export function isPresetField( field: CompositeWidgetStyleField ): field is CompositeWidgetPreset {
	return 'options' in field && ! ( 'style_prop' in field );
}

export function isQuickEditField( field: CompositeWidgetStyleField ): field is CompositeWidgetQuickEdit {
	return 'style_prop' in field && ! ( 'options' in field );
}

// The empty list is shared, so hooks that depend on the sections don't re-run on every render.
export function getStyleSections( definition: DefinitionStyle | null | undefined ): CompositeWidgetStyleSection[] {
	return definition?.style?.sections ?? NO_SECTIONS;
}

export function getStylePresets( definition: DefinitionStyle ): CompositeWidgetPreset[] {
	return getStyleSections( definition ).flatMap( ( { fields } ) => fields.filter( isPresetField ) );
}
