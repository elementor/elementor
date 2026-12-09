import {
	type CompositeWidgetDefinition,
	type CompositeWidgetField,
	type CompositeWidgetFieldGroup,
	type CompositeWidgetGeneralEntry,
	type CompositeWidgetGeneralSection,
	type CompositeWidgetRepeater,
	type CompositeWidgetSectionField,
	type CompositeWidgetSettingField,
} from '../types';

export function getGeneralEntries( definition: CompositeWidgetDefinition ): CompositeWidgetGeneralEntry[] {
	return definition.general ?? [];
}

export function getSectionFields( section: CompositeWidgetGeneralSection ): CompositeWidgetSectionField[] {
	return section.fields.flatMap( ( field ) => ( isGroup( field ) ? field.fields : [ field ] ) );
}

export function isSettingField( field: CompositeWidgetSectionField ): field is CompositeWidgetSettingField {
	return 'setting' in field.target;
}

export function isPartField( field: CompositeWidgetSectionField ): field is CompositeWidgetField {
	return ! isSettingField( field );
}

export function isSection( entry: CompositeWidgetGeneralEntry ): entry is CompositeWidgetGeneralSection {
	return 'section' in entry;
}

export function isRepeater( entry: CompositeWidgetGeneralEntry ): entry is CompositeWidgetRepeater {
	return 'repeater' in entry;
}

function isGroup( field: CompositeWidgetSectionField | CompositeWidgetFieldGroup ): field is CompositeWidgetFieldGroup {
	return 'fields' in field;
}
