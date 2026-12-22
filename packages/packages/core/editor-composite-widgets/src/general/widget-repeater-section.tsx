import * as React from 'react';
import { Section } from '@elementor/editor-editing-panel';
import { type ElementID } from '@elementor/editor-elements';

import { type CompositeWidgetRepeater } from '../types';
import { type SectionToggle } from './general-fields';
import { PartToggleSection } from './part-toggle-section';
import { WidgetListField } from './widget-list-field';
import { WidgetRepeater } from './widget-repeater';

type Props = {
	rootId: ElementID;
	repeater: CompositeWidgetRepeater;
	toggle?: SectionToggle | null;
};

export function WidgetRepeaterSection( { rootId, repeater, toggle }: Props ) {
	const content = (
		<>
			{ ( repeater.list_fields ?? [] ).map( ( field, index ) => (
				<WidgetListField key={ index } rootId={ rootId } field={ field } />
			) ) }
			<WidgetRepeater rootId={ rootId } repeater={ repeater } />
		</>
	);

	if ( toggle ) {
		return (
			<PartToggleSection
				parentId={ rootId }
				part={ toggle.part }
				title={ repeater.label }
				label={ toggle.group.label }
				hasContent
			>
				{ content }
			</PartToggleSection>
		);
	}

	return (
		<Section title={ repeater.label } defaultExpanded>
			{ content }
		</Section>
	);
}
