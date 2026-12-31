import {
	type CompositeWidgetDefinition,
	type CompositeWidgetFieldGroup,
	type CompositeWidgetGeneralEntry,
	type CompositeWidgetGeneralSection,
	type CompositeWidgetPartField,
	type CompositeWidgetRepeater,
	type CompositeWidgetSectionField,
	type CompositeWidgetSettingField,
	type CompositeWidgetSlotField,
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

export function isPartField( field: CompositeWidgetSectionField ): field is CompositeWidgetPartField {
	return 'part' in field.target;
}

export function isSlotField( field: CompositeWidgetPartField ): field is CompositeWidgetSlotField {
	return ! ( 'prop' in field.target );
}

export function isSection( entry: CompositeWidgetGeneralEntry ): entry is CompositeWidgetGeneralSection {
	return 'section' in entry;
}

export function isRepeater( entry: CompositeWidgetGeneralEntry ): entry is CompositeWidgetRepeater {
	return 'repeater' in entry;
}

export function getFollowers(
	definition: CompositeWidgetDefinition | null,
	leader: CompositeWidgetRepeater
): CompositeWidgetRepeater[] {
	return getRepeaters( definition ).filter( ( { follows } ) => follows === leader.repeater );
}

export function getLeader(
	definition: CompositeWidgetDefinition,
	repeater: CompositeWidgetRepeater
): CompositeWidgetRepeater {
	return getRepeaters( definition ).find( ( { repeater: id } ) => id === repeater.follows ) ?? repeater;
}

export function getRepeaters( definition: CompositeWidgetDefinition | null ): CompositeWidgetRepeater[] {
	return definition ? getGeneralEntries( definition ).filter( isRepeater ) : [];
}

export function isGroup(
	field: CompositeWidgetSectionField | CompositeWidgetFieldGroup
): field is CompositeWidgetFieldGroup {
	return 'fields' in field;
}

export function getRemovablePart( field: CompositeWidgetSectionField | CompositeWidgetFieldGroup ): string | null {
	if ( isGroup( field ) ) {
		return field.removable?.part ?? null;
	}

	if ( true === field.removable ) {
		return isPartField( field ) ? field.target.part : null;
	}

	if ( field.removable && 'part' in field.removable ) {
		return field.removable.part;
	}

	return null;
}

export type SectionToggle = {
	group: CompositeWidgetFieldGroup;
	part: string;
};

export function getSectionToggle( section: CompositeWidgetGeneralSection ): SectionToggle | null {
	const [ onlyEntry ] = section.fields;

	if ( section.fields.length !== 1 || ! isGroup( onlyEntry ) ) {
		return null;
	}

	const part = getRemovablePart( onlyEntry );

	return part ? { group: onlyEntry, part } : null;
}

export function findListToggle(
	definition: CompositeWidgetDefinition,
	repeater: CompositeWidgetRepeater
): SectionToggle | null {
	for ( const entry of getGeneralEntries( definition ) ) {
		const toggle = isSection( entry ) ? getListToggle( entry, repeater ) : null;

		if ( toggle ) {
			return toggle;
		}
	}

	return null;
}

export function isListToggleSection(
	definition: CompositeWidgetDefinition,
	section: CompositeWidgetGeneralSection
): boolean {
	return getRepeaters( definition ).some(
		( repeater ) => ! repeater.follows && Boolean( getListToggle( section, repeater ) )
	);
}

function getListToggle( section: CompositeWidgetGeneralSection, repeater: CompositeWidgetRepeater ) {
	const toggle = getSectionToggle( section );

	if ( ! toggle || toggle.group.fields.length || toggle.part !== repeater.container ) {
		return null;
	}

	return toggle;
}

export function isRemovablePart( definition: CompositeWidgetDefinition, part: string ): boolean {
	for ( const entry of getGeneralEntries( definition ) ) {
		if ( isSection( entry ) && sectionHasRemovablePart( entry, part ) ) {
			return true;
		}

		if ( isRepeater( entry ) && repeaterHasRemovablePart( entry, part ) ) {
			return true;
		}
	}

	return false;
}

function sectionHasRemovablePart( section: CompositeWidgetGeneralSection, part: string ): boolean {
	return section.fields.some( ( entry ) => {
		if ( getRemovablePart( entry ) === part ) {
			return true;
		}

		return isGroup( entry ) && entry.fields.some( ( field ) => getRemovablePart( field ) === part );
	} );
}

function repeaterHasRemovablePart( repeater: CompositeWidgetRepeater, part: string ): boolean {
	const fields = [ ...repeater.item_fields, ...( repeater.list_fields ?? [] ) ];

	return fields.some( ( field ) => getRemovablePart( field ) === part );
}
