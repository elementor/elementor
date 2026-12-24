import * as React from 'react';
import { Section } from '@elementor/editor-editing-panel';
import { type ElementID } from '@elementor/editor-elements';

import { type CompositeWidgetRepeater } from '../types';
import { type SectionToggle } from './general-fields';
import { useRemovablePart } from './use-removable-part';
import { WidgetListField } from './widget-list-field';
import { WidgetRepeater } from './widget-repeater';

type Props = {
	rootId: ElementID;
	repeater: CompositeWidgetRepeater;
	toggle?: SectionToggle | null;
};

export function WidgetRepeaterSection( { rootId, repeater, toggle }: Props ) {
	const removable = useRemovablePart( rootId, toggle?.part ?? null, toggle?.group.label ?? '' );

	return (
		<Section title={ repeater.label } defaultExpanded removable={ removable }>
			{ ( repeater.list_fields ?? [] ).map( ( field, index ) => (
				<WidgetListField key={ index } rootId={ rootId } field={ field } />
			) ) }
			<WidgetRepeater rootId={ rootId } repeater={ repeater } />
		</Section>
	);
}
