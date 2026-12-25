import * as React from 'react';
import {
	type Control,
	type ControlItem,
	type ControlsSection,
	type Element,
	type ElementControl,
} from '@elementor/editor-elements';
import { type Props, type PropsSchema } from '@elementor/editor-props';
import { SessionStorageProvider } from '@elementor/session';
import { Divider, Stack, Typography } from '@elementor/ui';

import { useElement } from '../contexts/element-context';
import { useDefaultPanelSettings } from '../hooks/use-default-panel-settings';
import { isHiddenByAncestor } from '../utils/ancestor-dependency-utils';
import { extractDependencyEffect } from '../utils/prop-dependency-utils';
import { Section } from './section';
import { SectionsList } from './sections-list';
import { SettingsControl } from './settings-control';

export const SettingsTab = () => {
	const { elementType, element, settings } = useElement();
	const settingsDefault = useDefaultPanelSettings();
	const currentSettings = settings as Props;

	const isDefaultExpanded = ( sectionId: string | null | undefined ) =>
		!! sectionId && settingsDefault.defaultSectionsExpanded.settings?.includes( sectionId );

	return (
		<SessionStorageProvider prefix={ element.id }>
			<SectionsList>
				{ elementType.controls.map( ( control, index ) => {
					if ( isControl( control ) ) {
						return <SettingsControl key={ getKey( control, element ) } control={ control } />;
					}

					const { type, value } = control;

					if ( type === 'section' ) {
						const sectionItems = renderSectionItems( {
							items: value.items,
							element,
							propsSchema: elementType.propsSchema,
							settings: currentSettings,
						} );

						if ( ! sectionItems.length ) {
							return null;
						}

						return (
							<Section
								title={ value.label }
								key={ type + '.' + index }
								defaultExpanded={ isDefaultExpanded( value.id ) }
							>
								{ sectionItems }
							</Section>
						);
					}

					return null;
				} ) }
			</SectionsList>
		</SessionStorageProvider>
	);
};

function getKey( control: Control | ElementControl, element: Element ) {
	if ( control.type === 'control' ) {
		return control.value.bind + '.' + element.id;
	}

	return control.value.type + '.' + element.id;
}

function isControl( control: ControlItem ): control is Control | ElementControl {
	return control.type === 'control' || control.type === 'element-control';
}

type RenderSectionItemsArgs = {
	items?: ControlItem[];
	element: Element;
	propsSchema: PropsSchema;
	settings: Props;
};

function renderSectionItems( { items, element, propsSchema, settings }: RenderSectionItemsArgs ) {
	const rendered: React.ReactElement[] = [];

	items?.forEach( ( item, index ) => {
		if ( item.type === 'section' ) {
			const groupItems = renderControls( item.value.items, element, propsSchema, settings );

			if ( ! groupItems.length ) {
				return;
			}

			if ( rendered.length ) {
				rendered.push( <Divider key={ `divider.${ index }` } /> );
			}

			rendered.push( <ControlsGroup key={ getGroupKey( item, index ) } section={ item } items={ groupItems } /> );

			return;
		}

		rendered.push( ...renderControls( [ item ], element, propsSchema, settings ) );
	} );

	return rendered;
}

function renderControls( items: ControlItem[], element: Element, propsSchema: PropsSchema, settings: Props ) {
	return items.flatMap( ( item ) => {
		if ( ! isControl( item ) ) {
			// Groups do not nest further.
			return [];
		}

		if ( item.type === 'control' && isControlHiddenByDependencies( item, propsSchema, settings, element.id ) ) {
			return [];
		}

		return [ <SettingsControl key={ getKey( item, element ) } control={ item } /> ];
	} );
}

function getGroupKey( section: ControlsSection, index: number ) {
	return `group.${ section.value.id ?? index }`;
}

// A section inside a section renders as a titled group that cannot be collapsed.
const ControlsGroup = ( { section, items }: { section: ControlsSection; items: React.ReactElement[] } ) => (
	<Stack gap={ 2.5 } role="group" aria-label={ section.value.label }>
		<Typography variant="caption" color="text.primary" fontWeight="bold">
			{ section.value.label }
		</Typography>
		{ items }
	</Stack>
);

function isControlHiddenByDependencies(
	control: Control,
	propsSchema: PropsSchema,
	settings: Props,
	elementId: string
) {
	const { bind } = control.value;
	const { isHidden } = extractDependencyEffect( bind, propsSchema, settings );

	return isHidden || isHiddenByAncestor( elementId, propsSchema[ bind ] );
}
