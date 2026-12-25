import * as React from 'react';
import { useMemo } from 'react';
import {
	ElementProvider,
	getControlsByBind,
	type Removable,
	RemovableRow,
	SettingsControl,
	SettingsFieldStoreProvider,
	useElement,
} from '@elementor/editor-editing-panel';
import { type ElementType } from '@elementor/editor-elements';
import { SessionStorageProvider } from '@elementor/session';

import { type CompositeWidgetSettingField, type CompositeWidgetSettings } from '../types';
import { useWidgetConfig } from '../widget-settings/use-widget-config';
import { widgetConfigStore } from '../widget-settings/widget-config';
import { toQuickAccessControl } from './widget-general-field';

const SESSION_STORAGE_SCOPE = 'widget-settings';

type WidgetSettingFieldProps = {
	field: CompositeWidgetSettingField;
	settings: CompositeWidgetSettings;
	title: string;
	removable?: Removable | null;
};

// The widget's settings act as the root's element type, so a setting renders with the registered control
// (dynamic tags included) while its value lives on the root's widget marker instead of its settings.
export function WidgetSettingField( { field, settings, title, removable }: WidgetSettingFieldProps ) {
	const { element } = useElement();
	const config = useWidgetConfig( element.id );
	const elementType = useWidgetSettingsElementType( element.type, settings, title );
	const control = getControlsByBind( settings.controls )[ field.target.setting ];

	if ( ! control || removable?.isShown === false ) {
		return removable ? <RemovableRow removable={ removable } /> : null;
	}

	return (
		<ElementProvider element={ element } elementType={ elementType } settings={ config }>
			<SettingsFieldStoreProvider store={ widgetConfigStore }>
				<SessionStorageProvider prefix={ `${ element.id }/${ SESSION_STORAGE_SCOPE }` }>
					<SettingsControl control={ toQuickAccessControl( control, field.label ) } removable={ removable } />
				</SessionStorageProvider>
			</SettingsFieldStoreProvider>
		</ElementProvider>
	);
}

function useWidgetSettingsElementType( key: string, settings: CompositeWidgetSettings, title: string ) {
	return useMemo< ElementType >(
		() => ( { key, title, controls: settings.controls, propsSchema: settings.schema } ),
		[ key, title, settings ]
	);
}
