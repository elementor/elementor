import * as React from 'react';
import { useEffect } from 'react';
import { type MyWidgetsSectionProps, type MyWidgetsSectionStatus } from '@elementor/editor-elements-panel';
import { hasProInstalled } from '@elementor/utils';

import { CompositeWidgetsList } from './composite-widgets-list';
import { CompositeWidgetsPromo } from './composite-widgets-promo';
import { useListedCompositeWidgets } from './use-listed-composite-widgets';

export function CompositeWidgetsSection( { searchQuery, onClearSearch, onStatusChange }: MyWidgetsSectionProps ) {
	const hasWidgets = useListedCompositeWidgets().length > 0;
	const hasPro = hasProInstalled();
	const status = getStatus( hasPro, hasWidgets );

	useEffect( () => {
		onStatusChange?.( status );
	}, [ status, onStatusChange ] );

	if ( status === 'promotion' ) {
		return <CompositeWidgetsPromo />;
	}

	return status === 'listed' ? <CompositeWidgetsList searchQuery={ searchQuery } onClearSearch={ onClearSearch } /> : null;
}

function getStatus( hasPro: boolean, hasWidgets: boolean ): MyWidgetsSectionStatus {
	if ( ! hasPro ) {
		return 'promotion';
	}

	return hasWidgets ? 'listed' : 'empty';
}
