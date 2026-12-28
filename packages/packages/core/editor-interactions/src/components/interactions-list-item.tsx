import * as React from 'react';
import { useCallback } from 'react';
import { Divider, Tab, TabPanel, Tabs, useTabs } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { useInteractionsContext } from '../contexts/interactions-context';
import { useInteractionItemContext } from '../contexts/interactions-item-context';
import type { InteractionItemPropValue, InteractionItemValue } from '../types';
import { extractString } from '../utils/prop-value-utils';
import { InteractionDetails } from './interaction-details';
import { InteractionSettings } from './interaction-settings';

type InteractionTabValue = 'details' | 'settings';

export const InteractionsListItem = ( {
	index,
	value: interaction,
}: {
	index: number;
	value: InteractionItemPropValue;
} ) => {
	const { getTabsProps, getTabProps, getTabPanelProps } = useTabs< InteractionTabValue >( 'details' );

	const { elementId } = useInteractionsContext();
	const context = useInteractionItemContext();

	const handleChange = useCallback(
		( newInteractionValue: InteractionItemValue ) => {
			context?.onInteractionChange( index, newInteractionValue );
		},
		[ context, index ]
	);

	const handlePlayInteraction = useCallback(
		( interactionId: string ) => {
			context?.onPlayInteraction( interactionId );
		},
		[ context ]
	);

	const interactionId = extractString( interaction.value.interaction_id );

	return (
		<>
			<Tabs
				size="small"
				variant="fullWidth"
				aria-label={ __( 'Interaction', 'elementor' ) }
				{ ...getTabsProps() }
			>
				<Tab label={ __( 'Details', 'elementor' ) } { ...getTabProps( 'details' ) } />
				<Tab label={ __( 'Settings', 'elementor' ) } { ...getTabProps( 'settings' ) } />
			</Tabs>

			<Divider />

			<TabPanel sx={ { p: 0 } } { ...getTabPanelProps( 'details' ) }>
				<InteractionDetails
					key={ interactionId }
					elementId={ elementId }
					interaction={ interaction.value }
					onChange={ handleChange }
					onPlayInteraction={ handlePlayInteraction }
				/>
			</TabPanel>

			<TabPanel sx={ { p: 0 } } { ...getTabPanelProps( 'settings' ) }>
				<InteractionSettings
					key={ interactionId }
					interaction={ interaction.value }
					onChange={ handleChange }
				/>
			</TabPanel>
		</>
	);
};
