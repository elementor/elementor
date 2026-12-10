import { getStylesFieldComponent, type StylesFieldComponent } from '@elementor/editor-editing-panel';

import {
	type CompositeWidgetPreset,
	type CompositeWidgetQuickEdit,
	type CompositeWidgetStyleField,
	type CompositeWidgetStyleSection,
} from '../types';
import { isPresetField, isQuickEditField } from '../widget-styles/style-sections';
import { type PresetsState, type PresetState } from './appearance/use-presets-state';
import { type QuickEditTargets, type QuickEditTargetsByField } from './use-quick-edit-targets';

export type VisiblePresetField = {
	kind: 'preset';
	preset: CompositeWidgetPreset;
	state: PresetState;
};

export type VisibleQuickEditField = {
	kind: 'quickEdit';
	quickEdit: CompositeWidgetQuickEdit;
	targets: QuickEditTargets;
	Field: StylesFieldComponent;
};

export type VisibleStyleField = VisiblePresetField | VisibleQuickEditField;

export type VisibleStyleSection = {
	section: string;
	fields: VisibleStyleField[];
};

export function getVisibleStyleSections(
	sections: CompositeWidgetStyleSection[],
	presetsState: PresetsState,
	quickEditTargets: QuickEditTargetsByField
): VisibleStyleSection[] {
	return sections
		.map( ( { section, fields } ) => ( {
			section,
			fields: fields.flatMap( ( field ) => getVisibleStyleField( field, presetsState, quickEditTargets ) ),
		} ) )
		.filter( ( { fields } ) => fields.length > 0 );
}

function getVisibleStyleField(
	field: CompositeWidgetStyleField,
	presetsState: PresetsState,
	quickEditTargets: QuickEditTargetsByField
): VisibleStyleField[] {
	if ( isPresetField( field ) ) {
		const state = presetsState[ field.id ];

		return state ? [ { kind: 'preset', preset: field, state } ] : [];
	}

	if ( ! isQuickEditField( field ) ) {
		return [];
	}

	const targets = quickEditTargets.get( field ) ?? null;
	const Field = getStylesFieldComponent( field.style_prop );

	return targets && Field ? [ { kind: 'quickEdit', quickEdit: field, targets, Field } ] : [];
}
