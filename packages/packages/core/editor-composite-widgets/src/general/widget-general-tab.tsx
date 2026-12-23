import * as React from 'react';
import { RemovableRow, Section, SectionsList, SettingsTab, useElement } from '@elementor/editor-editing-panel';
import { type ElementID } from '@elementor/editor-elements';

import {
	type CompositeWidgetDefinition,
	type CompositeWidgetFieldGroup,
	type CompositeWidgetGeneralSection,
	type CompositeWidgetSectionField,
} from '../types';
import {
	findListToggle,
	getGeneralEntries,
	getRemovablePart,
	getSectionFields,
	getSectionToggle,
	isGroup,
	isListToggleSection,
	isPartField,
	isRepeater,
	isSection,
	isSettingField,
} from './general-fields';
import { NewerVersionNotice } from './newer-version-notice';
import { useRemovablePart } from './use-removable-part';
import { useWidgetDefinition } from './use-widget-definition';
import { useWidgetPartElements, type WidgetPartElement } from './use-widget-part-elements';
import { WidgetGeneralField } from './widget-general-field';
import { WidgetRepeaterSection } from './widget-repeater-section';
import { WidgetSettingField } from './widget-setting-field';

export function WidgetGeneralTab() {
	const { element } = useElement();
	const definition = useWidgetDefinition( element.id );

	if ( ! definition ) {
		return null;
	}

	return <WidgetGeneral rootId={ element.id } definition={ definition } />;
}

type WidgetGeneralProps = {
	rootId: ElementID;
	definition: CompositeWidgetDefinition;
};

function WidgetGeneral( { rootId, definition }: WidgetGeneralProps ) {
	return (
		<>
			<NewerVersionNotice widgetId={ definition.id } />
			<SectionsList>
				{ getGeneralEntries( definition ).map( ( entry, index ) => {
					if ( isSection( entry ) ) {
						if ( isListToggleSection( definition, entry ) ) {
							return null;
						}

						return (
							<WidgetSection
								key={ index }
								rootId={ rootId }
								section={ entry }
								definition={ definition }
							/>
						);
					}

					if ( isRepeater( entry ) ) {
						return (
							<WidgetRepeaterSection
								key={ index }
								rootId={ rootId }
								repeater={ entry }
								toggle={ findListToggle( definition, entry ) }
							/>
						);
					}

					return null;
				} ) }
			</SectionsList>
			<SettingsTab />
		</>
	);
}

type WidgetSectionProps = {
	rootId: ElementID;
	section: CompositeWidgetGeneralSection;
	definition: CompositeWidgetDefinition;
};

type WidgetPartElementsMap = Record< string, WidgetPartElement | null >;

function WidgetSection( { rootId, section, definition }: WidgetSectionProps ) {
	const partElements = useWidgetPartElements(
		rootId,
		getSectionFields( section )
			.filter( isPartField )
			.map( ( { target } ) => target.part )
	);
	const sectionToggle = getSectionToggle( section );
	const removable = useRemovablePart( rootId, sectionToggle?.part ?? null, sectionToggle?.group.label ?? '' );
	const entries = sectionToggle ? sectionToggle.group.fields : section.fields;

	return (
		<Section title={ section.section } defaultExpanded removable={ removable }>
			{ entries.map( ( entry, index ) =>
				isGroup( entry ) ? (
					<WidgetFieldGroup
						key={ index }
						rootId={ rootId }
						group={ entry }
						definition={ definition }
						partElements={ partElements }
					/>
				) : (
					<WidgetSectionField
						key={ index }
						rootId={ rootId }
						field={ entry }
						definition={ definition }
						partElements={ partElements }
					/>
				)
			) }
		</Section>
	);
}

type WidgetFieldGroupProps = {
	rootId: ElementID;
	group: CompositeWidgetFieldGroup;
	definition: CompositeWidgetDefinition;
	partElements: WidgetPartElementsMap;
};

function WidgetFieldGroup( { rootId, group, definition, partElements }: WidgetFieldGroupProps ) {
	const groupPart = getRemovablePart( group );
	const [ onlyField ] = group.fields;
	const isSingleField = Boolean( groupPart ) && group.fields.length === 1 && ! getRemovablePart( onlyField );
	const removable = useRemovablePart( rootId, isSingleField ? null : groupPart, group.label );

	if ( groupPart && isSingleField ) {
		return (
			<WidgetSectionField
				rootId={ rootId }
				field={ { ...onlyField, label: group.label, removable: { part: groupPart } } }
				definition={ definition }
				partElements={ partElements }
			/>
		);
	}

	return (
		<>
			{ removable && <RemovableRow removable={ removable } /> }
			{ removable?.isShown !== false &&
				group.fields.map( ( field, index ) => (
					<WidgetSectionField
						key={ index }
						rootId={ rootId }
						field={ field }
						definition={ definition }
						partElements={ partElements }
					/>
				) ) }
		</>
	);
}

type WidgetSectionFieldProps = {
	rootId: ElementID;
	field: CompositeWidgetSectionField;
	definition: CompositeWidgetDefinition;
	partElements: WidgetPartElementsMap;
};

function WidgetSectionField( { rootId, field, definition, partElements }: WidgetSectionFieldProps ) {
	const removable = useRemovablePart( rootId, getRemovablePart( field ), field.label );

	if ( ! isSettingField( field ) ) {
		return (
			<WidgetGeneralField
				field={ field }
				partElement={ partElements[ field.target.part ] ?? null }
				removable={ removable }
			/>
		);
	}

	if ( ! definition.settings ) {
		return null;
	}

	return (
		<WidgetSettingField
			field={ field }
			settings={ definition.settings }
			title={ definition.title }
			removable={ removable }
		/>
	);
}
