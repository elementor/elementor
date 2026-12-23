import * as React from 'react';
import { Section, SectionsList, SettingsTab, useElement } from '@elementor/editor-editing-panel';
import { type ElementID } from '@elementor/editor-elements';

import { type CompositeWidgetDefinition, type CompositeWidgetGeneralSection } from '../types';
import {
	getGeneralEntries,
	getSectionFields,
	isPartField,
	isRepeater,
	isSection,
	isSettingField,
} from './general-fields';
import { NewerVersionNotice } from './newer-version-notice';
import { useWidgetDefinition } from './use-widget-definition';
import { useWidgetPartElements } from './use-widget-part-elements';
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

function WidgetSection( { rootId, section, definition }: WidgetSectionProps ) {
	const fields = getSectionFields( section );
	const partElements = useWidgetPartElements(
		rootId,
		fields.filter( isPartField ).map( ( { target } ) => target.part )
	);

	return (
		<Section title={ section.section } defaultExpanded>
			{ fields.map( ( field, fieldIndex ) => {
				if ( isSettingField( field ) ) {
					return definition.settings ? (
						<WidgetSettingField
							key={ fieldIndex }
							field={ field }
							settings={ definition.settings }
							title={ definition.title }
						/>
					) : null;
				}

				return (
					<WidgetGeneralField
						key={ fieldIndex }
						field={ field }
						partElement={ partElements[ field.target.part ] ?? null }
					/>
				);
			} ) }
		</Section>
	);
}
