import * as React from 'react';
import { useCallback, useState } from 'react';
import { SessionStorageProvider } from '@elementor/session';
import { Stack } from '@elementor/ui';

import { InteractionsProvider, useInteractionsContext } from '../contexts/interactions-context';
import { PopupStateProvider } from '../contexts/popup-state-context';
import { useElementInteractions } from '../hooks/use-element-interactions';
import type { ElementInteractions } from '../types';
import { EmptyState } from './empty-state';
import { InteractionsList } from './interactions-list';

type InteractionsTabProps = {
	elementId: string;
	label?: string;
	showEmptyState?: boolean;
};

export const InteractionsTab = ( props: InteractionsTabProps ) => {
	return (
		<PopupStateProvider>
			<InteractionsTabContent { ...props } />
		</PopupStateProvider>
	);
};

function InteractionsTabContent( { elementId, label, showEmptyState = true }: InteractionsTabProps ) {
	const existingInteractions = useElementInteractions( elementId ) as unknown as ElementInteractions | undefined;
	const firstInteractionState = useState< boolean >( false );
	const hasInteractions = existingInteractions?.items?.length || firstInteractionState[ 0 ];

	return (
		<SessionStorageProvider prefix={ elementId }>
			{ hasInteractions || ! showEmptyState ? (
				<InteractionsProvider elementId={ elementId }>
					<InteractionsContent
						firstInteractionState={ firstInteractionState }
						label={ label }
						showEmptyState={ showEmptyState }
					/>
				</InteractionsProvider>
			) : (
				<EmptyState
					elementId={ elementId }
					onCreateInteraction={ () => {
						firstInteractionState[ 1 ]( true );
					} }
				/>
			) }
		</SessionStorageProvider>
	);
}

function InteractionsContent( {
	firstInteractionState,
	label,
	showEmptyState,
}: {
	firstInteractionState: [ boolean, ( value: boolean ) => void ];
	label?: string;
	showEmptyState: boolean;
} ) {
	const { interactions, setInteractions, playInteractions } = useInteractionsContext();

	const applyInteraction = useCallback(
		( newInteractions: ElementInteractions ) => {
			firstInteractionState[ 1 ]( false );
			if ( ! newInteractions ) {
				setInteractions( undefined );
				return;
			}

			setInteractions( newInteractions );
		},
		[ setInteractions, firstInteractionState ]
	);

	return (
		<Stack sx={ showEmptyState ? { m: 1, p: 1.5 } : undefined } gap={ 2 }>
			<InteractionsList
				label={ label }
				triggerCreateOnShowEmpty={ firstInteractionState[ 0 ] }
				interactions={ interactions }
				onSelectInteractions={ applyInteraction }
				onPlayInteraction={ playInteractions }
			/>
		</Stack>
	);
}
