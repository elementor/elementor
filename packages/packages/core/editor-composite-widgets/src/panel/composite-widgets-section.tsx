import * as React from 'react';
import { useEffect } from 'react';
import { type MyWidgetsSectionProps, type MyWidgetsSectionStatus } from '@elementor/editor-elements-panel';
import { hasProInstalled } from '@elementor/utils';

import { CompositeWidgetsPromo } from './composite-widgets-promo';

// Core only promotes: Pro registers its own section, which lists the widgets.
export function CompositeWidgetsSection( { onStatusChange }: MyWidgetsSectionProps ) {
	const status: MyWidgetsSectionStatus = hasProInstalled() ? 'empty' : 'promotion';

	useEffect( () => {
		onStatusChange?.( status, 0 );
	}, [ status, onStatusChange ] );

	return status === 'promotion' ? <CompositeWidgetsPromo /> : null;
}
