import * as React from 'react';
import { type ControlVariant } from '@elementor/editor-controls';
import { ElementProvider, SettingsControl, useControlsByWidgetType } from '@elementor/editor-editing-panel';
import { type Control } from '@elementor/editor-elements';
import { SessionStorageProvider } from '@elementor/session';

import { type CompositeWidgetField } from '../types';
import { PartEnabledRow } from './part-enabled-switch';
import { QUICK_ACCESS_LAYOUTS } from './quick-access-layouts';
import { getRemovablePartFieldSwitchPlacement } from './removable-part-field-switch-placement';
import {
	RemovablePartFieldTargetProvider,
	useRemovablePartFieldTargetContext,
} from './removable-part-field-target-context';
import { type WidgetPartElement } from './use-widget-part-elements';

type Props = {
	field: CompositeWidgetField;
	partElement: WidgetPartElement | null;
};

export function WidgetGeneralField( { field, partElement }: Props ) {
	const controls = useControlsByWidgetType( partElement?.element.type ?? '' );
	const control = controls[ field.target.prop ];
	const removablePart = useRemovablePartFieldTargetContext();

	if ( ! partElement || ! control ) {
		return null;
	}

	const switchPlacement = removablePart ? getRemovablePartFieldSwitchPlacement( control ) : null;
	const settingsControl = (
		<ElementProvider { ...partElement }>
			<SessionStorageProvider prefix={ partElement.element.id }>
				<SettingsControl
					control={ toQuickAccessControl( control, field.label, {
						hasExternalLabel: switchPlacement === 'labeled-row',
					} ) }
				/>
			</SessionStorageProvider>
		</ElementProvider>
	);

	if ( ! removablePart ) {
		return settingsControl;
	}

	if ( switchPlacement === 'labeled-row' ) {
		return (
			<>
				<PartEnabledRow
					parentId={ removablePart.parentId }
					part={ removablePart.part }
					label={ removablePart.label }
				/>
				{ settingsControl }
			</>
		);
	}

	return (
		<RemovablePartFieldTargetProvider
			{ ...removablePart }
			target={ { elementId: partElement.element.id, bind: field.target.prop } }
		>
			{ settingsControl }
		</RemovablePartFieldTargetProvider>
	);
}

const QUICK_ACCESS_CONTROL_VARIANT: ControlVariant = 'compact';

type QuickAccessControlOptions = {
	hasExternalLabel?: boolean;
};

export function toQuickAccessControl(
	control: Control,
	label: string,
	options: QuickAccessControlOptions = {}
): Control {
	const layout = options.hasExternalLabel ? 'full' : QUICK_ACCESS_LAYOUTS[ control.value.type ];

	return {
		...control,
		value: {
			...control.value,
			label: options.hasExternalLabel ? '' : label,
			props: { ...control.value.props, controlVariant: QUICK_ACCESS_CONTROL_VARIANT },
			...( layout && { meta: { ...control.value.meta, layout } } ),
		},
	};
}
