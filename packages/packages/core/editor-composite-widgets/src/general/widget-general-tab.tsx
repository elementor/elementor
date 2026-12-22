import * as React from 'react';
import { Section, SectionsList, SettingsTab, useElement } from '@elementor/editor-editing-panel';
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
import { PartToggleSection } from './part-toggle-section';
import { useWidgetDefinition } from './use-widget-definition';
import { useWidgetPartElements, type WidgetPartElement } from './use-widget-part-elements';
import { WidgetGeneralField } from './widget-general-field';
import { WidgetPartToggle } from './widget-part-toggle';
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

	if ( sectionToggle ) {
		return (
			<PartToggleSection
				parentId={ rootId }
				part={ sectionToggle.part }
				title={ section.section }
				label={ sectionToggle.group.label }
				hasContent={ sectionToggle.group.fields.length > 0 }
			>
				{ sectionToggle.group.fields.map( ( field, index ) => (
					<WidgetSectionField
						key={ index }
						rootId={ rootId }
						field={ field }
						definition={ definition }
						partElements={ partElements }
					/>
				) ) }
			</PartToggleSection>
		);
	}

	return (
		<Section title={ section.section } defaultExpanded>
			{ section.fields.map( ( entry, index ) =>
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

	if ( groupPart && group.fields.length === 1 && ! getRemovablePart( onlyField ) ) {
		return (
			<WidgetPartToggle parentId={ rootId } part={ groupPart } label={ group.label } placement="field">
				{ renderSectionField( { ...onlyField, label: group.label }, definition, partElements ) }
			</WidgetPartToggle>
		);
	}

	return (
		<WidgetPartToggle parentId={ rootId } part={ groupPart } label={ group.label }>
			{ group.fields.map( ( field, index ) => (
				<WidgetSectionField
					key={ index }
					rootId={ rootId }
					field={ field }
					definition={ definition }
					partElements={ partElements }
				/>
			) ) }
		</WidgetPartToggle>
	);
}

type WidgetSectionFieldProps = {
	rootId: ElementID;
	field: CompositeWidgetSectionField;
	definition: CompositeWidgetDefinition;
	partElements: WidgetPartElementsMap;
};

function WidgetSectionField( { rootId, field, definition, partElements }: WidgetSectionFieldProps ) {
	return (
		<WidgetPartToggle
			parentId={ rootId }
			part={ getRemovablePart( field ) }
			label={ field.label }
			placement="field"
		>
			{ renderSectionField( field, definition, partElements ) }
		</WidgetPartToggle>
	);
}

function renderSectionField(
	field: CompositeWidgetSectionField,
	definition: CompositeWidgetDefinition,
	partElements: WidgetPartElementsMap
) {
	if ( isSettingField( field ) ) {
		return definition.settings ? (
			<WidgetSettingField field={ field } settings={ definition.settings } title={ definition.title } />
		) : null;
	}

	return <WidgetGeneralField field={ field } partElement={ partElements[ field.target.part ] ?? null } />;
}
