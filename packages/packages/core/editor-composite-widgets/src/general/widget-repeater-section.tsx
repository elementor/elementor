import * as React from 'react';
import { Section } from '@elementor/editor-editing-panel';
import { type ElementID } from '@elementor/editor-elements';

import { type CompositeWidgetDefinition, type CompositeWidgetRepeater } from '../types';
import { WidgetListField } from './widget-list-field';
import { WidgetRepeater } from './widget-repeater';

type Props = {
	rootId: ElementID;
	definition: CompositeWidgetDefinition;
	repeater: CompositeWidgetRepeater;
};

export function WidgetRepeaterSection( { rootId, definition, repeater }: Props ) {
	return (
		<Section title={ repeater.label } defaultExpanded>
			{ ( repeater.list_fields ?? [] ).map( ( field, index ) => (
				<WidgetListField key={ index } rootId={ rootId } field={ field } />
			) ) }
			<WidgetRepeater rootId={ rootId } definition={ definition } repeater={ repeater } />
		</Section>
	);
}
