import * as React from 'react';
import { SettingsFieldTargetsProvider } from '@elementor/editor-editing-panel';
import { type ElementID, getContainer } from '@elementor/editor-elements';
import { __privateUseListenTo as useListenTo, commandEndEvent } from '@elementor/editor-v1-adapters';

import { type CompositeWidgetField } from '../types';
import { findWidgetParts } from './find-widget-part';
import { useWidgetPartElements } from './use-widget-part-elements';
import { WidgetGeneralField } from './widget-general-field';

type Props = {
	rootId: ElementID;
	field: CompositeWidgetField;
};

export function WidgetListField( { rootId, field }: Props ) {
	const { part } = field.target;
	const partElements = useWidgetPartElements( rootId, [ part ] );
	const targetIds = useWidgetPartIds( rootId, part );

	return (
		<SettingsFieldTargetsProvider elementIds={ targetIds }>
			<WidgetGeneralField field={ field } partElement={ partElements[ part ] ?? null } />
		</SettingsFieldTargetsProvider>
	);
}

function useWidgetPartIds( rootId: ElementID, part: string ): ElementID[] {
	return useListenTo(
		[
			commandEndEvent( 'document/elements/create' ),
			commandEndEvent( 'document/elements/delete' ),
			commandEndEvent( 'document/elements/duplicate' ),
		],
		() => getWidgetPartIds( rootId, part ),
		[ rootId, part ]
	);
}

function getWidgetPartIds( rootId: ElementID, part: string ): ElementID[] {
	const root = getContainer( rootId );

	return root ? findWidgetParts( root, part ).map( ( { id } ) => id ) : [];
}
