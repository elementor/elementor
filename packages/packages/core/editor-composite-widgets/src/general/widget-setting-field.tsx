import * as React from 'react';
import { useMemo } from 'react';
import { PropKeyProvider, PropProvider, type SetValueMeta } from '@elementor/editor-controls';
import {
	BaseControl,
	ControlLabel,
	controlsRegistry,
	type ControlType,
	ControlTypeContainer,
	createTopLevelObjectType,
	ElementProvider,
	useElement,
} from '@elementor/editor-editing-panel';
import { type Control, type ControlItem, type ElementType } from '@elementor/editor-elements';
import { type CreateOptions } from '@elementor/editor-props';
import { SessionStorageProvider } from '@elementor/session';

import { type CompositeWidgetSettingField, type CompositeWidgetSettings } from '../types';
import { useWidgetConfig } from '../widget-settings/use-widget-config';
import {
	createUndoableWidgetConfigUpdate,
	type WidgetConfig,
	writeWidgetConfig,
} from '../widget-settings/widget-config';
import { toQuickAccessControl } from './widget-general-field';

type WidgetSettingFieldProps = {
	field: CompositeWidgetSettingField;
	settings: CompositeWidgetSettings;
	title: string;
};

// The widget's settings act as the root's element type, so a setting renders with the registered control
// (dynamic tags included) while its value lives on the root's widget marker instead of its settings.
export function WidgetSettingField( { field, settings, title }: WidgetSettingFieldProps ) {
	const { element } = useElement();
	const config = useWidgetConfig( element.id );
	const key = field.target.setting;
	const control = findSettingControl( settings.controls, key );

	const elementType = useMemo< ElementType >(
		() => ( { key: element.type, title, controls: settings.controls, propsSchema: settings.schema } ),
		[ element.type, title, settings ]
	);

	const propType = useMemo( () => createTopLevelObjectType( { schema: settings.schema } ), [ settings.schema ] );

	const updateConfig = useMemo(
		() => createUndoableWidgetConfigUpdate( element.id, field.label ),
		[ element.id, field.label ]
	);

	if ( ! control || ! controlsRegistry.get( control.value.type as ControlType ) ) {
		return null;
	}

	const value: WidgetConfig = { [ key ]: config[ key ] ?? null };

	// eslint-disable-next-line @typescript-eslint/no-unused-vars
	const setValue = ( newValue: WidgetConfig, _: CreateOptions = {}, meta?: SetValueMeta ) => {
		const { withHistory = true } = meta ?? {};
		const nextConfig = { ...config, [ key ]: newValue[ key ] ?? null };

		if ( withHistory ) {
			updateConfig( nextConfig );
		} else {
			writeWidgetConfig( element.id, nextConfig );
		}
	};

	const { value: controlValue } = toQuickAccessControl( control, field.label );
	const layout = controlValue.meta?.layout || controlsRegistry.getLayout( controlValue.type as ControlType );

	return (
		<ElementProvider element={ element } elementType={ elementType } settings={ config }>
			<SessionStorageProvider prefix={ element.id }>
				<PropProvider propType={ propType } value={ value } setValue={ setValue }>
					<PropKeyProvider bind={ key }>
						<ControlTypeContainer layout={ layout }>
							{ layout !== 'custom' && <ControlLabel>{ controlValue.label }</ControlLabel> }
							<BaseControl type={ controlValue.type as ControlType } props={ controlValue.props } />
						</ControlTypeContainer>
					</PropKeyProvider>
				</PropProvider>
			</SessionStorageProvider>
		</ElementProvider>
	);
}

function findSettingControl( controls: ControlItem[], key: string ): Control | null {
	return controls.find( ( item ): item is Control => item.type === 'control' && item.value.bind === key ) ?? null;
}
