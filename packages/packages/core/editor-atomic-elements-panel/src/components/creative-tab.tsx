import * as React from 'react';
import { useMemo, useState } from 'react';
import { Box, Typography } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { CREATIVE_CARDS_PER_ROW } from '../consts/creative-catalog';
import { getCreativeIdeas } from '../data/creative-catalog';
import { type CreativeIdea } from '../types/creative-idea';
import { filterCreativeIdeas } from '../utils/filter-creative-ideas';
import { CreativeIdeaCard } from './creative-idea-card';
import { CreativeIdeaDialog } from './creative-idea-dialog';
import { CreativeSearch } from './creative-search';

export function CreativeTab() {
	const allIdeas = useMemo( () => getCreativeIdeas(), [] );
	const [ query, setQuery ] = useState( '' );
	const [ selectedIdea, setSelectedIdea ] = useState< CreativeIdea | null >( null );
	const filteredIdeas = useMemo( () => filterCreativeIdeas( allIdeas, query ), [ allIdeas, query ] );
	const isSearching = query.trim() !== '';

	return (
		<>
			<CreativeSearch
				value={ query }
				isSearching={ isSearching }
				onChange={ setQuery }
				resultCount={ filteredIdeas.length }
			/>
			<Box sx={ { px: 2, py: 1.5 } }>
				{ filteredIdeas.length === 0 ? (
					<Box sx={ { py: 4, textAlign: 'center' } }>
						<Typography variant="body2" color="text.secondary">
							{ isSearching
								? __( 'No ideas found.', 'elementor' )
								: __( 'No creative ideas available.', 'elementor' ) }
						</Typography>
					</Box>
				) : (
					<Box
						sx={ {
							display: 'grid',
							gridTemplateColumns: `repeat(${ CREATIVE_CARDS_PER_ROW }, minmax(0, 1fr))`,
							gap: 1,
						} }
					>
						{ filteredIdeas.map( ( idea ) => (
							<CreativeIdeaCard key={ idea.id } idea={ idea } onSelect={ setSelectedIdea } />
						) ) }
					</Box>
				) }
			</Box>
			<CreativeIdeaDialog idea={ selectedIdea } onClose={ () => setSelectedIdea( null ) } />
		</>
	);
}
