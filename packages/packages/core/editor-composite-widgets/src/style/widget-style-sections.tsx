import * as React from 'react';
import { Section, SectionContent, SectionsList } from '@elementor/editor-editing-panel';
import { type ElementID } from '@elementor/editor-elements';

import { type CompositeWidgetStyleField, type CompositeWidgetStyleSection } from '../types';
import { isPresetField, isQuickEditField } from '../widget-styles/style-sections';
import { PresetField } from './appearance/preset-field';
import { type PresetsState } from './appearance/use-presets-state';
import { QuickEditField } from './quick-edit-field';
import { type QuickEditTargetsByField } from './use-quick-edit-targets';

type Props = {
	rootId: ElementID;
	sections: CompositeWidgetStyleSection[];
	presetsState: PresetsState;
	quickEditTargets: QuickEditTargetsByField;
};

export function WidgetStyleSections( { rootId, sections, presetsState, quickEditTargets }: Props ) {
	return (
		<SectionsList>
			{ sections.map( ( section, sectionIndex ) => (
				<Section key={ sectionIndex } title={ section.section } defaultExpanded>
					<SectionContent>
						{ section.fields.map( ( field, fieldIndex ) => (
							<WidgetStyleField
								key={ fieldIndex }
								rootId={ rootId }
								field={ field }
								presetsState={ presetsState }
								quickEditTargets={ quickEditTargets }
							/>
						) ) }
					</SectionContent>
				</Section>
			) ) }
		</SectionsList>
	);
}

type WidgetStyleFieldProps = {
	rootId: ElementID;
	field: CompositeWidgetStyleField;
	presetsState: PresetsState;
	quickEditTargets: QuickEditTargetsByField;
};

function WidgetStyleField( { rootId, field, presetsState, quickEditTargets }: WidgetStyleFieldProps ) {
	if ( isQuickEditField( field ) ) {
		return <QuickEditField quickEdit={ field } targets={ quickEditTargets.get( field ) ?? null } />;
	}

	if ( ! isPresetField( field ) ) {
		return null;
	}

	const state = presetsState[ field.id ];

	return state ? <PresetField rootId={ rootId } preset={ field } state={ state } /> : null;
}
