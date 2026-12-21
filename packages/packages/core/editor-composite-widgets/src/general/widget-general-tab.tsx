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
	getGeneralEntries,
	getRemovablePart,
	getSectionFields,
	isGroup,
	isPartField,
	isRepeater,
	isSection,
	isSettingField,
} from './general-fields';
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
						return <WidgetRepeaterSection key={ index } rootId={ rootId } repeater={ entry } />;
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
	const removablePart = getRemovablePart( group );
	const content = group.fields.map( ( field, index ) => (
		<WidgetSectionField
			key={ index }
			rootId={ rootId }
			field={ field }
			definition={ definition }
			partElements={ partElements }
		/>
	) );

	if ( ! removablePart ) {
		return <>{ content }</>;
	}

	return (
		<WidgetPartToggle parentId={ rootId } part={ removablePart } label={ group.label }>
			{ content }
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
	const removablePart = getRemovablePart( field );
	const content = renderSectionField( field, definition, partElements );

	if ( ! removablePart ) {
		return content;
	}

	return (
		<WidgetPartToggle parentId={ rootId } part={ removablePart } label={ field.label } placement="field">
			{ content }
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
