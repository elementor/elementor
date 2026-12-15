import * as React from 'react';

import { panel as componentPropertiesPanel } from './components/component-properties-panel/component-properties-panel';
import { CreateComponentForm } from './components/create-component-form/create-component-form';
import { EditComponent } from './components/edit-component/edit-component';
import { CleanupOverridablePropsOnDeleteAndDetach } from './sync/cleanup-overridable-props-on-delete-and-detach';
import { SanitizeOverridableProps } from './sync/sanitize-overridable-props';

export function ComponentPropertiesPanelInjection() {
	return <componentPropertiesPanel.component />;
}

export function TopInjections() {
	return (
		<>
			<CreateComponentForm />
			<EditComponent />
		</>
	);
}

export function LogicInjections() {
	return (
		<>
			<SanitizeOverridableProps />
			<CleanupOverridablePropsOnDeleteAndDetach />
		</>
	);
}
