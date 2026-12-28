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
import { Box } from '@elementor/ui';

import { type CompositeWidgetPartField } from '../types';
import { useFieldFocus } from './field-focus';
import { isSlotField } from './general-fields';
import { type WidgetPartElement } from './use-widget-part-elements';
import { WidgetSlotField } from './widget-slot-field';

type Props = {
	// Only fields that map to a single part can take focus; repeater fields repeat their part names.
	rootId?: ElementID;
	field: CompositeWidgetPartField;
	partElement: WidgetPartElement | null;
	removable?: Removable | null;
};

export function WidgetGeneralField( { rootId, field, partElement, removable }: Props ) {
	const controls = useControlsByWidgetType( partElement?.element.type ?? '' );
	const focusRef = useFieldFocus< HTMLDivElement >( { rootId, part: field.target.part } );

	if ( isSlotField( field ) ) {
		return <WidgetSlotField label={ field.label } partElement={ partElement } removable={ removable } />;
	}

	const control = controls[ field.target.prop ];

	if ( ! partElement || ! control || removable?.isShown === false ) {
		return removable ? <RemovableRow removable={ removable } /> : null;
	}

	return (
		<Box ref={ focusRef }>
			<ElementProvider { ...partElement }>
				<SessionStorageProvider prefix={ partElement.element.id }>
					<SettingsControl control={ toQuickAccessControl( control, field.label ) } removable={ removable } />
				</SessionStorageProvider>
			</ElementProvider>
		</Box>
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
	// Drop the control's promotion (e.g. Ally's "Improve" on Heading and Paragraph text). The widget's General tab
	// reuses each part atom's control, so the same promotion would repeat on every text field of the widget.
	// The atom's own settings panel still shows it.
	const { promotion: _promotion, ...props } = control.value.props ?? {};

	return {
		...control,
		value: {
			...control.value,
			label,
			props: { ...props, controlVariant: QUICK_ACCESS_CONTROL_VARIANT },
			...( layout && { meta: { ...control.value.meta, layout } } ),
		},
	};
}
