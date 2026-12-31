import * as React from 'react';
import { Section } from '@elementor/editor-editing-panel';
import { type ElementID } from '@elementor/editor-elements';

import { type CompositeWidgetRepeater } from '../types';
import { type SectionToggle } from './general-fields';
import { useRemovablePart } from './use-removable-part';
import { WidgetListField } from './widget-list-field';
import { WidgetRepeater } from './widget-repeater';

const NO_FOLLOWERS: CompositeWidgetRepeater[] = [];

type Props = {
	rootId: ElementID;
	repeater: CompositeWidgetRepeater;
	followers?: CompositeWidgetRepeater[];
	toggle?: SectionToggle | null;
};

export function WidgetRepeaterSection( { rootId, repeater, followers = NO_FOLLOWERS, toggle }: Props ) {
	const removable = useRemovablePart( rootId, toggle?.part ?? null, toggle?.group.label ?? '' );
	const listFields = [ repeater, ...followers ].flatMap( ( { list_fields: fields } ) => fields ?? [] );

	return (
		<Section title={ repeater.label } defaultExpanded removable={ removable }>
			{ listFields.map( ( field, index ) => (
				<WidgetListField key={ index } rootId={ rootId } field={ field } />
			) ) }
			<WidgetRepeater rootId={ rootId } repeater={ repeater } followers={ followers } />
		</Section>
	);
}
