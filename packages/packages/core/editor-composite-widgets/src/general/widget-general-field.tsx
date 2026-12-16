import * as React from 'react';
import { type ControlVariant } from '@elementor/editor-controls';
import { ElementProvider, SettingsControl, useControlsByWidgetType } from '@elementor/editor-editing-panel';
import { type Control, type ControlLayout, type ElementID } from '@elementor/editor-elements';
import { SessionStorageProvider } from '@elementor/session';
import { Box } from '@elementor/ui';

import { type CompositeWidgetField } from '../types';
import { useFieldFocus } from './field-focus';
import { type WidgetPartElement } from './use-widget-part-elements';

type Props = {
	// Only fields that map to a single part can take focus; repeater fields repeat their part names.
	rootId?: ElementID;
	field: CompositeWidgetField;
	partElement: WidgetPartElement | null;
};

export function WidgetGeneralField( { rootId, field, partElement }: Props ) {
	const controls = useControlsByWidgetType( partElement?.element.type ?? '' );
	const control = controls[ field.target.prop ];
	const focusRef = useFieldFocus< HTMLDivElement >( { rootId, part: field.target.part } );

	if ( ! partElement || ! control ) {
		return null;
	}

	return (
		<Box ref={ focusRef }>
			<ElementProvider { ...partElement }>
				<SessionStorageProvider prefix={ partElement.element.id }>
					<SettingsControl control={ toQuickAccessControl( control, field.label ) } />
				</SessionStorageProvider>
			</ElementProvider>
		</Box>
	);
}

const QUICK_ACCESS_CONTROL_VARIANT: ControlVariant = 'compact';

// Compact controls that sit beside their label instead of under it.
const QUICK_ACCESS_LAYOUTS: Partial< Record< string, ControlLayout > > = {
	'svg-media': 'two-columns',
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
