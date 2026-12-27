import * as React from 'react';
import { type ControlVariant } from '@elementor/editor-controls';
import {
	ElementProvider,
	type Removable,
	RemovableRow,
	SettingsControl,
	useControlsByWidgetType,
} from '@elementor/editor-editing-panel';
import { type Control, type ControlLayout } from '@elementor/editor-elements';
import { SessionStorageProvider } from '@elementor/session';

import { type CompositeWidgetPartField } from '../types';
import { isSlotField } from './general-fields';
import { type WidgetPartElement } from './use-widget-part-elements';
import { WidgetSlotField } from './widget-slot-field';

type Props = {
	field: CompositeWidgetPartField;
	partElement: WidgetPartElement | null;
	removable?: Removable | null;
};

export function WidgetGeneralField( { field, partElement, removable }: Props ) {
	const controls = useControlsByWidgetType( partElement?.element.type ?? '' );

	if ( isSlotField( field ) ) {
		return <WidgetSlotField label={ field.label } partElement={ partElement } removable={ removable } />;
	}

	const control = controls[ field.target.prop ];

	if ( ! partElement || ! control || removable?.isShown === false ) {
		return removable ? <RemovableRow removable={ removable } /> : null;
	}

	return (
		<ElementProvider { ...partElement }>
			<SessionStorageProvider prefix={ partElement.element.id }>
				<SettingsControl control={ toQuickAccessControl( control, field.label ) } removable={ removable } />
			</SessionStorageProvider>
		</ElementProvider>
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
			// The divider separates the control from its neighbors in the atom's own settings, which aren't here.
			meta: { ...control.value.meta, ...( layout && { layout } ), topDivider: false },
		},
	};
}
