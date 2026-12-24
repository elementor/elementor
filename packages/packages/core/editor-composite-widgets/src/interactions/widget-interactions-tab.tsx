import * as React from 'react';
import { Section, SectionsList, useElement } from '@elementor/editor-editing-panel';
import { type ElementID, useElementEditorSettings } from '@elementor/editor-elements';
import { InteractionsTab } from '@elementor/editor-interactions';
import { Divider, Typography } from '@elementor/ui';
import { __, sprintf } from '@wordpress/i18n';

import { useWidgetDefinition } from '../general/use-widget-definition';
import { type CompositeWidgetDefinition } from '../types';
import { useWidgetInteractionsSections, type WidgetInteractionsItem } from './use-widget-interactions-sections';

export function WidgetInteractionsTab() {
	const { element } = useElement();
	const definition = useWidgetDefinition( element.id );

	return (
		<SectionsList>
			<InteractionsTab elementId={ element.id } />
			{ definition && <WidgetPartsInteractions rootId={ element.id } definition={ definition } /> }
		</SectionsList>
	);
}

type WidgetPartsInteractionsProps = {
	rootId: ElementID;
	definition: CompositeWidgetDefinition;
};

function WidgetPartsInteractions( { rootId, definition }: WidgetPartsInteractionsProps ) {
	const sections = useWidgetInteractionsSections( rootId, definition );

	if ( ! sections.length ) {
		return null;
	}

	return (
		<>
			<Divider />
			{ sections.map( ( section ) => (
				<Section key={ section.title } title={ section.title }>
					{ section.items.map( ( item ) => (
						<SectionItem key={ 'heading' in item ? item.part : item.elementId } item={ item } />
					) ) }
				</Section>
			) ) }
		</>
	);
}

function SectionItem( { item }: { item: WidgetInteractionsItem } ) {
	if ( 'heading' in item ) {
		return (
			<Typography variant="caption" color="text.tertiary" fontWeight="bold">
				{ item.heading }
			</Typography>
		);
	}

	if ( 'itemId' in item ) {
		return (
			<RepeaterPartInteractions elementId={ item.elementId } itemId={ item.itemId } index={ item.itemIndex } />
		);
	}

	return <InteractionsTab elementId={ item.elementId } label={ item.label } showEmptyState={ false } />;
}

type RepeaterPartInteractionsProps = {
	elementId: ElementID;
	itemId: ElementID;
	index: number;
};

function RepeaterPartInteractions( { elementId, itemId, index }: RepeaterPartInteractionsProps ) {
	const editorSettings = useElementEditorSettings( itemId );
	/* translators: %d: The item's position in the list. */
	const label = editorSettings?.title || sprintf( __( 'Item %d', 'elementor' ), index + 1 );

	return <InteractionsTab elementId={ elementId } label={ label } showEmptyState={ false } />;
}
