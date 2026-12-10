import { useMemo } from 'react';
import { getStylesFieldComponent } from '@elementor/editor-editing-panel';
import { type ElementID } from '@elementor/editor-elements';

import { type CompositeWidgetStyleSection } from '../types';
import { isPresetField, isQuickEditField } from '../widget-styles/style-sections';
import { type PresetsState, usePresetsState } from './appearance/use-presets-state';
import { type QuickEditTargetsByField, useQuickEditTargets } from './use-quick-edit-targets';
import { getVisibleStyleSections } from './visible-style-sections';

type VisibleStyleSections = {
	sections: CompositeWidgetStyleSection[];
	presetsState: PresetsState;
	quickEditTargets: QuickEditTargetsByField;
};

export function useVisibleStyleSections(
	rootId: ElementID,
	sections: CompositeWidgetStyleSection[]
): VisibleStyleSections {
	const { presets, quickEdits } = useMemo( () => {
		const fields = sections.flatMap( ( section ) => section.fields );

		return {
			presets: fields.filter( isPresetField ),
			quickEdits: fields
				.filter( isQuickEditField )
				.filter( ( quickEdit ) => getStylesFieldComponent( quickEdit.style_prop ) ),
		};
	}, [ sections ] );

	const presetsState = usePresetsState( rootId, presets );
	const quickEditTargets = useQuickEditTargets( rootId, quickEdits );

	const visibleSections = useMemo(
		() => getVisibleStyleSections( sections, presetsState, quickEditTargets ),
		[ sections, presetsState, quickEditTargets ]
	);

	return { sections: visibleSections, presetsState, quickEditTargets };
}
