import * as React from 'react';
import { List } from '@elementor/ui';

import { type CompositeWidgetDefinition } from '../types';
import { CompositeWidgetItem } from './composite-widget-item';
import { useInsertableCompositeWidgets } from './use-insertable-composite-widgets';

export type RenderCompositeWidgetItem = ( definition: CompositeWidgetDefinition ) => React.ReactNode;

export type CompositeWidgetsListProps = {
	renderItem?: RenderCompositeWidgetItem;
};

const renderDefaultItem: RenderCompositeWidgetItem = ( definition ) => (
	<CompositeWidgetItem definition={ definition } />
);

export function CompositeWidgetsList( { renderItem = renderDefaultItem }: CompositeWidgetsListProps ) {
	const definitions = useInsertableCompositeWidgets();

	if ( ! definitions.length ) {
		return null;
	}

	return (
		<List sx={ { display: 'flex', flexDirection: 'column', gap: 1 } }>
			{ definitions.map( ( definition ) => (
				<React.Fragment key={ definition.id }>{ renderItem( definition ) }</React.Fragment>
			) ) }
		</List>
	);
}
