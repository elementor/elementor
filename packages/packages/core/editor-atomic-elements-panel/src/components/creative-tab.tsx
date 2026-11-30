import * as React from 'react';
import { useMemo, useState } from 'react';
import { notify } from '@elementor/editor-notifications';
import { Box, Stack } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { getCreativeIdeas } from '../data/creative-catalog';
import { type CreativeIdea } from '../types/creative-idea';
import { CreativeIdeaCard } from './creative-idea-card';
import { CreativeIdeaDialog } from './creative-idea-dialog';

export function CreativeTab() {
	const ideas = useMemo( () => getCreativeIdeas(), [] );
	const [ selectedIdea, setSelectedIdea ] = useState< CreativeIdea | null >( null );

	const handleCopied = () => {
		notify( {
			id: 'creative-prompt-copied',
			message: __( 'Prompt copied to clipboard.', 'elementor' ),
			type: 'success',
		} );
	};

	return (
		<>
			<Box sx={ { px: 2, py: 1.5 } }>
				<Stack spacing={ 1.25 }>
					{ ideas.map( ( idea ) => (
						<CreativeIdeaCard key={ idea.id } idea={ idea } onSelect={ setSelectedIdea } />
					) ) }
				</Stack>
			</Box>
			<CreativeIdeaDialog
				idea={ selectedIdea }
				onClose={ () => setSelectedIdea( null ) }
				onCopied={ handleCopied }
			/>
		</>
	);
}