import * as React from 'react';
import { InfoAlert } from '@elementor/editor-ui';
import { __useSelector as useSelector } from '@elementor/store';
import { Box } from '@elementor/ui';
import { __, sprintf } from '@wordpress/i18n';

import { selectDefinitions } from '../store/store';

type Props = {
	widgetId: string;
};

export function NewerVersionNotice( { widgetId }: Props ) {
	const newerWidget = useNewerWidget( widgetId );

	if ( ! newerWidget ) {
		return null;
	}

	return (
		<Box sx={ { px: 2, pt: 2 } }>
			<InfoAlert>
				{ sprintf(
					/* translators: %s: The title of the newer widget. */
					__( 'A newer widget based on this one is available: %s', 'elementor' ),
					newerWidget.title
				) }
			</InfoAlert>
		</Box>
	);
}

// Read from the store, not from `useWidgetDefinition`, which keeps the definition it first found for the element.
function useNewerWidget( widgetId: string ) {
	const definitions = useSelector( selectDefinitions );
	const newerWidgetId = definitions[ widgetId ]?.superseded_by;

	return newerWidgetId ? definitions[ newerWidgetId ] : undefined;
}
