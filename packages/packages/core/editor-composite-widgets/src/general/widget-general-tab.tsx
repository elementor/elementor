import * as React from 'react';
import { Section, SectionsList, SettingsTab, useElement } from '@elementor/editor-editing-panel';
import { type ElementID } from '@elementor/editor-elements';

import { type CompositeWidgetDefinition, type CompositeWidgetGeneralSection } from '../types';
import { getGeneralEntries, getSectionFields, isRepeater, isSection } from './general-fields';
import { useWidgetDefinition } from './use-widget-definition';
import { useWidgetPartElements } from './use-widget-part-elements';
import { WidgetGeneralField } from './widget-general-field';
import { WidgetRepeaterSection } from './widget-repeater-section';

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
						return <WidgetSection key={ index } rootId={ rootId } section={ entry } />;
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
};

function WidgetSection( { rootId, section }: WidgetSectionProps ) {
	const fields = getSectionFields( section );
	const partElements = useWidgetPartElements(
		rootId,
		fields.map( ( { target } ) => target.part )
	);

	return (
		<Section title={ section.section } defaultExpanded>
			{ fields.map( ( field, fieldIndex ) => (
				<WidgetGeneralField
					key={ fieldIndex }
					rootId={ rootId }
					field={ field }
					partElement={ partElements[ field.target.part ] ?? null }
				/>
			) ) }
		</Section>
	);
}
