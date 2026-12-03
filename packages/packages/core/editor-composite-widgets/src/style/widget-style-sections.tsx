import * as React from 'react';
import { useMemo } from 'react';
import { Section, SectionContent, SectionsList } from '@elementor/editor-editing-panel';
import { type ElementID } from '@elementor/editor-elements';

import { type CompositeWidgetStyleField, type CompositeWidgetStyleSection } from '../types';
import { isPresetField, isQuickEditField } from '../widget-styles/style-sections';
import { PresetField } from './appearance/preset-field';
import { type PresetsState, usePresetsState } from './appearance/use-presets-state';
import { QuickEditField } from './quick-edit-field';

type Props = {
	rootId: ElementID;
	sections: CompositeWidgetStyleSection[];
};

export function WidgetStyleSections( { rootId, sections }: Props ) {
	const presets = useMemo( () => sections.flatMap( ( { fields } ) => fields.filter( isPresetField ) ), [ sections ] );
	const presetsState = usePresetsState( rootId, presets );

	if ( ! sections.length ) {
		return null;
	}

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
};

function WidgetStyleField( { rootId, field, presetsState }: WidgetStyleFieldProps ) {
	if ( isQuickEditField( field ) ) {
		return <QuickEditField rootId={ rootId } quickEdit={ field } />;
	}

	if ( ! isPresetField( field ) ) {
		return null;
	}

	const state = presetsState[ field.id ];

	return state ? <PresetField rootId={ rootId } preset={ field } state={ state } /> : null;
}
