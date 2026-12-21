import * as React from 'react';
import { useLayoutEffect, useRef } from 'react';
import { type ControlVariant } from '@elementor/editor-controls';
import { ElementProvider, SettingsControl, useControlsByWidgetType } from '@elementor/editor-editing-panel';
import { type Control, type ControlLayout } from '@elementor/editor-elements';
import { SessionStorageProvider } from '@elementor/session';

import { type CompositeWidgetField } from '../types';
import { getRemovablePartFieldSwitchPlacement } from './removable-part-field-switch-placement';
import { useRemovablePartFieldTargetContext } from './removable-part-field-target-context';
import { type WidgetPartElement } from './use-widget-part-elements';

type Props = {
	field: CompositeWidgetField;
	partElement: WidgetPartElement | null;
};

export function WidgetGeneralField( { field, partElement }: Props ) {
	const controls = useControlsByWidgetType( partElement?.element.type ?? '' );
	const control = controls[ field.target.prop ];
	const controlType = control?.value.type;
	const controlRef = useRef( control );
	controlRef.current = control;
	const removablePartTarget = useRemovablePartFieldTargetContext();
	const setRemovablePartTarget = removablePartTarget?.setTarget;
	const setRemovablePartSwitchPlacement = removablePartTarget?.setSwitchPlacement;

	useLayoutEffect( () => {
		const currentControl = controlRef.current;

		if ( ! setRemovablePartTarget || ! setRemovablePartSwitchPlacement || ! partElement || ! currentControl ) {
			return;
		}

		const switchPlacement = getRemovablePartFieldSwitchPlacement( currentControl );
		setRemovablePartSwitchPlacement( switchPlacement );

		if ( switchPlacement === 'control-header' ) {
			setRemovablePartTarget( {
				elementId: partElement.element.id,
				bind: field.target.prop,
			} );
		} else {
			setRemovablePartTarget( null );
		}

		return () => {
			setRemovablePartSwitchPlacement( null );
			setRemovablePartTarget( null );
		};
	}, [ controlType, field.target.prop, partElement, setRemovablePartSwitchPlacement, setRemovablePartTarget ] );

	if ( ! partElement || ! control ) {
		return null;
	}

	const usesLabeledRowSwitch = removablePartTarget?.switchPlacement === 'labeled-row';

	return (
		<ElementProvider { ...partElement }>
			<SessionStorageProvider prefix={ partElement.element.id }>
				<SettingsControl
					control={ toQuickAccessControl( control, field.label, {
						hideLabel: usesLabeledRowSwitch,
						useFullWidthLayout: usesLabeledRowSwitch,
					} ) }
				/>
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

type QuickAccessControlOptions = {
	hideLabel?: boolean;
	useFullWidthLayout?: boolean;
};

export function toQuickAccessControl( control: Control, label: string, options: QuickAccessControlOptions = {} ): Control {
	const quickAccessLayout = QUICK_ACCESS_LAYOUTS[ control.value.type ];
	const layout = options.useFullWidthLayout ? 'full' : quickAccessLayout;

	return {
		...control,
		value: {
			...control.value,
			label: options.hideLabel ? '' : label,
			props: { ...control.value.props, controlVariant: QUICK_ACCESS_CONTROL_VARIANT },
			...( layout && { meta: { ...control.value.meta, layout } } ),
		},
	};
}
