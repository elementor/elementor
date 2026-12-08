import * as React from 'react';
import { hasProInstalled } from '@elementor/utils';

import { CompositeWidgetsEmptyState } from './composite-widgets-empty-state';
import { CompositeWidgetsList } from './composite-widgets-list';
import { CompositeWidgetsPromo } from './composite-widgets-promo';
import { useListedCompositeWidgets } from './use-listed-composite-widgets';

export function CompositeWidgetsSection() {
	const hasWidgets = useListedCompositeWidgets().length > 0;

	if ( ! hasProInstalled() ) {
		return <CompositeWidgetsPromo />;
	}

	return hasWidgets ? <CompositeWidgetsList /> : <CompositeWidgetsEmptyState />;
}
