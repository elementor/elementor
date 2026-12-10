import { type CompositeWidgetStyleField, type CompositeWidgetStyleSection } from '../types';
import { isPresetField, isQuickEditField } from '../widget-styles/style-sections';
import { type PresetsState } from './appearance/use-presets-state';
import { type QuickEditTargetsByField } from './use-quick-edit-targets';

export function getVisibleStyleSections(
	sections: CompositeWidgetStyleSection[],
	presetsState: PresetsState,
	quickEditTargets: QuickEditTargetsByField
): CompositeWidgetStyleSection[] {
	return sections
		.map( ( section ) => ( {
			...section,
			fields: section.fields.filter( ( field ) => isVisibleField( field, presetsState, quickEditTargets ) ),
		} ) )
		.filter( ( { fields } ) => fields.length > 0 );
}

function isVisibleField(
	field: CompositeWidgetStyleField,
	presetsState: PresetsState,
	quickEditTargets: QuickEditTargetsByField
): boolean {
	if ( isPresetField( field ) ) {
		return !! presetsState[ field.id ];
	}

	return isQuickEditField( field ) && !! quickEditTargets.get( field );
}
