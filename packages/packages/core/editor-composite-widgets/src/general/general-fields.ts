import {
	type CompositeWidgetDefinition,
	type CompositeWidgetField,
	type CompositeWidgetFieldGroup,
	type CompositeWidgetGeneralEntry,
	type CompositeWidgetGeneralSection,
	type CompositeWidgetRepeater,
} from '../types';

export function getGeneralEntries( definition: CompositeWidgetDefinition ): CompositeWidgetGeneralEntry[] {
	return definition.general ?? [];
}

export function getSectionFields( section: CompositeWidgetGeneralSection ): CompositeWidgetField[] {
	return section.fields.flatMap( ( field ) => ( isGroup( field ) ? field.fields : [ field ] ) );
}

export function isSection( entry: CompositeWidgetGeneralEntry ): entry is CompositeWidgetGeneralSection {
	return 'section' in entry;
}

export function isRepeater( entry: CompositeWidgetGeneralEntry ): entry is CompositeWidgetRepeater {
	return 'repeater' in entry;
}

function isGroup( field: CompositeWidgetField | CompositeWidgetFieldGroup ): field is CompositeWidgetFieldGroup {
	return 'fields' in field;
}
