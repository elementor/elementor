import * as React from 'react';
import { Section, SectionContent, SectionsList } from '@elementor/editor-editing-panel';
import { type ElementID } from '@elementor/editor-elements';

import { PresetField } from './appearance/preset-field';
import { QuickEditField } from './quick-edit-field';
import { type VisibleStyleField, type VisibleStyleSection } from './visible-style-sections';

type Props = {
	rootId: ElementID;
	sections: VisibleStyleSection[];
};

export function WidgetStyleSections( { rootId, sections }: Props ) {
	return (
		<SectionsList>
			{ sections.map( ( section, sectionIndex ) => (
				<Section key={ sectionIndex } title={ section.section } defaultExpanded>
					<SectionContent>
						{ section.fields.map( ( field, fieldIndex ) => (
							<WidgetStyleField key={ fieldIndex } rootId={ rootId } field={ field } />
						) ) }
					</SectionContent>
				</Section>
			) ) }
		</SectionsList>
	);
}

type WidgetStyleFieldProps = {
	rootId: ElementID;
	field: VisibleStyleField;
};

function WidgetStyleField( { rootId, field }: WidgetStyleFieldProps ) {
	if ( field.kind === 'quickEdit' ) {
		return <QuickEditField quickEdit={ field.quickEdit } targets={ field.targets } Field={ field.Field } />;
	}

	return <PresetField rootId={ rootId } preset={ field.preset } state={ field.state } />;
}
