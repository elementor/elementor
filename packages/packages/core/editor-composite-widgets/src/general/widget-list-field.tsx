import * as React from 'react';
import { SettingsFieldTargetsProvider } from '@elementor/editor-editing-panel';
import { type ElementID, getContainer } from '@elementor/editor-elements';

import { useThrottledListenTo } from '../hooks/use-throttled-listen-to';
import { type CompositeWidgetField } from '../types';
import { findWidgetPartIds } from './find-widget-part';
import { getRemovablePart } from './general-fields';
import { PART_STRUCTURE_EVENTS } from './part-structure-events';
import { useWidgetPartElements } from './use-widget-part-elements';
import { WidgetGeneralField } from './widget-general-field';
import { WidgetPartToggle } from './widget-part-toggle';

type Props = {
	rootId: ElementID;
	field: CompositeWidgetField;
};

export function WidgetListField( { rootId, field }: Props ) {
	const { part } = field.target;
	const partElements = useWidgetPartElements( rootId, [ part ] );
	const targetIds = useWidgetPartIds( rootId, part );
	return (
		<WidgetPartToggle
			parentId={ rootId }
			part={ getRemovablePart( field ) }
			label={ field.label }
			placement="field"
		>
			<SettingsFieldTargetsProvider elementIds={ targetIds }>
				<WidgetGeneralField field={ field } partElement={ partElements[ part ] ?? null } />
			</SettingsFieldTargetsProvider>
		</WidgetPartToggle>
	);
}

function useWidgetPartIds( rootId: ElementID, part: string ): ElementID[] {
	return useThrottledListenTo( PART_STRUCTURE_EVENTS, () => getWidgetPartIds( rootId, part ), [ rootId, part ], {
		isEqual: haveSameIds,
	} );
}

function haveSameIds( previous: ElementID[], next: ElementID[] ): boolean {
	return previous.length === next.length && previous.every( ( id, index ) => id === next[ index ] );
}

function getWidgetPartIds( rootId: ElementID, part: string ): ElementID[] {
	const root = getContainer( rootId );

	return root ? findWidgetPartIds( root, part ) : [];
}
