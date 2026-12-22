import * as React from 'react';
import { type ControlVariant } from '@elementor/editor-controls';
import { ElementProvider, SettingsControl, useControlsByWidgetType } from '@elementor/editor-editing-panel';
import { type Control, type ControlLayout } from '@elementor/editor-elements';
import { SessionStorageProvider } from '@elementor/session';

import { type CompositeWidgetField } from '../types';
import { PartToggleField, PendingPartToggleField } from './part-toggle-field';
import { type WidgetPartElement } from './use-widget-part-elements';

type Props = {
	field: CompositeWidgetField;
	partElement: WidgetPartElement | null;
};

export function WidgetGeneralField( { field, partElement }: Props ) {
	const controls = useControlsByWidgetType( partElement?.element.type ?? '' );
	const control = controls[ field.target.prop ];

	if ( ! partElement || ! control ) {
		return <PendingPartToggleField />;
	}

	return (
		<PartToggleField controlType={ control.value.type }>
			<ElementProvider { ...partElement }>
				<SessionStorageProvider prefix={ partElement.element.id }>
					<SettingsControl control={ toQuickAccessControl( control, field.label ) } />
				</SessionStorageProvider>
			</ElementProvider>
		</PartToggleField>
	);
}

const QUICK_ACCESS_CONTROL_VARIANT: ControlVariant = 'compact';

// Compact controls that sit beside their label instead of under it.
const QUICK_ACCESS_LAYOUTS: Partial< Record< string, ControlLayout > > = {
	'svg-media': 'two-columns',
	video: 'two-columns',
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
