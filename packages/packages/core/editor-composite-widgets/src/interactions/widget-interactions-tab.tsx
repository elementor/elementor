import * as React from 'react';
import { SectionsList, useElement } from '@elementor/editor-editing-panel';
import { type ElementID } from '@elementor/editor-elements';
import { InteractionsTab } from '@elementor/editor-interactions';

import { useWidgetDefinition } from '../general/use-widget-definition';
import { type CompositeWidgetDefinition } from '../types';
import { useWidgetInteractionsSections } from './use-widget-interactions-sections';

export function WidgetInteractionsTab() {
	const { element } = useElement();
	const definition = useWidgetDefinition( element.id );

	return (
		<SectionsList>
			<InteractionsTab elementId={ element.id } />
			{ definition && <WidgetPartsInteractions rootId={ element.id } definition={ definition } /> }
		</SectionsList>
	);
}

type WidgetPartsInteractionsProps = {
	rootId: ElementID;
	definition: CompositeWidgetDefinition;
};

function WidgetPartsInteractions( { rootId, definition }: WidgetPartsInteractionsProps ) {
	const sections = useWidgetInteractionsSections( rootId, definition );

	return (
		<>
			{ sections.map( ( section ) => (
				<InteractionsTab
					key={ section.elementId }
					elementId={ section.elementId }
					label={ section.label }
					showEmptyState={ false }
				/>
			) ) }
		</>
	);
}
