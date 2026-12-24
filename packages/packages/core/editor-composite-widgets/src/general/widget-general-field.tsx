import * as React from 'react';
import { type ControlVariant } from '@elementor/editor-controls';
import {
	ElementProvider,
	type Removable,
	RemovableRow,
	SettingsControl,
	useControlsByWidgetType,
} from '@elementor/editor-editing-panel';
import { type Control, type ControlLayout, type ElementID } from '@elementor/editor-elements';
import { SessionStorageProvider } from '@elementor/session';

import { type CompositeWidgetDefinition, type CompositeWidgetField } from '../types';
import { findPartInDefinition } from './part-template';
import { useWidgetDefinition } from './use-widget-definition';
import { type WidgetPartElement } from './use-widget-part-elements';

type Props = {
	rootId: ElementID;
	field: CompositeWidgetField;
	partElement: WidgetPartElement | null;
	removable?: Removable | null;
};

export function WidgetGeneralField( { rootId, field, partElement, removable }: Props ) {
	const definition = useWidgetDefinition( rootId );
	// A hidden part has no element, so its type comes from the template: the row then still knows its control.
	const partType = partElement?.element.type ?? getPartTemplateType( definition, field.target.part );
	const baseControl = useControlsByWidgetType( partType ?? '' )[ field.target.prop ];
	const control = baseControl ? toQuickAccessControl( baseControl, field.label ) : null;

	if ( ! partElement || ! control || removable?.isShown === false ) {
		return removable ? <RemovableRow removable={ removable } control={ control } /> : null;
	}

	return (
		<ElementProvider { ...partElement }>
			<SessionStorageProvider prefix={ partElement.element.id }>
				<SettingsControl control={ control } removable={ removable } />
			</SessionStorageProvider>
		</ElementProvider>
	);
}

function getPartTemplateType( definition: CompositeWidgetDefinition | null, part: string ): string | null {
	const node = definition ? findPartInDefinition( definition, part )?.partNode : null;

	return node?.widgetType || node?.elType || null;
}

const QUICK_ACCESS_CONTROL_VARIANT: ControlVariant = 'compact';

// Compact controls that sit beside their label instead of under it. The compact image and video controls draw
// their own row (label and bar), so their layout is `custom`.
const QUICK_ACCESS_LAYOUTS: Partial< Record< string, ControlLayout > > = {
	'svg-media': 'two-columns',
	video: 'custom',
};

export function toQuickAccessControl( control: Control, label: string ): Control {
	const layout = QUICK_ACCESS_LAYOUTS[ control.value.type ];

	return {
		...control,
		value: {
			...control.value,
			label,
			props: { ...control.value.props, controlVariant: QUICK_ACCESS_CONTROL_VARIANT },
			...( layout && { meta: { ...control.value.meta, layout } } ),
		},
	};
}
