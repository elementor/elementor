import * as React from 'react';
import { Section, SectionContent, SectionsList } from '@elementor/editor-editing-panel';
import { type ElementID } from '@elementor/editor-elements';
import { __ } from '@wordpress/i18n';

import { type CompositeWidgetPreset } from '../../types';
import { PresetField } from './preset-field';
import { usePresetsState } from './use-presets-state';

type Props = {
	rootId: ElementID;
	presets: CompositeWidgetPreset[];
};

export function AppearanceSection( { rootId, presets }: Props ) {
	if ( ! presets.length ) {
		return null;
	}

	return (
		<SectionsList>
			<Section title={ __( 'Appearance', 'elementor' ) } defaultExpanded>
				<SectionContent>
					<PresetFields key={ rootId } rootId={ rootId } presets={ presets } />
				</SectionContent>
			</Section>
		</SectionsList>
	);
}

function PresetFields( { rootId, presets }: Props ) {
	const presetsState = usePresetsState( rootId, presets );

	return (
		<>
			{ presets.map( ( preset ) => {
				const state = presetsState[ preset.id ];

				return state && <PresetField key={ preset.id } rootId={ rootId } preset={ preset } state={ state } />;
			} ) }
		</>
	);
}
