import { useMemo } from 'react';
import { type ElementID } from '@elementor/editor-elements';

import { type CompositeWidgetStyleSection } from '../types';
import { isPresetField, isQuickEditField } from '../widget-styles/style-sections';
import { usePresetsState } from './appearance/use-presets-state';
import { useQuickEditTargets } from './use-quick-edit-targets';
import { getVisibleStyleSections, type VisibleStyleSection } from './visible-style-sections';

export function useVisibleStyleSections(
	rootId: ElementID,
	sections: CompositeWidgetStyleSection[]
): VisibleStyleSection[] {
	const fields = useMemo( () => sections.flatMap( ( { fields: sectionFields } ) => sectionFields ), [ sections ] );
	const presets = useMemo( () => fields.filter( isPresetField ), [ fields ] );
	const quickEdits = useMemo( () => fields.filter( isQuickEditField ), [ fields ] );

	const presetsState = usePresetsState( rootId, presets );
	const quickEditTargets = useQuickEditTargets( rootId, quickEdits );

	return useMemo(
		() => getVisibleStyleSections( sections, presetsState, quickEditTargets ),
		[ sections, presetsState, quickEditTargets ]
	);
}
