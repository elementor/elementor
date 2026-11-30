import * as React from 'react';
import { useMemo, useState } from 'react';
import { Box, Typography } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { getCreativeSections } from '../data/creative-catalog';
import { type CreativeIdea } from '../types/creative-idea';
import { filterCreativeSections } from '../utils/filter-creative-sections';
import { CreativeIdeaDialog } from './creative-idea-dialog';
import { CreativeSearch } from './creative-search';
import { CreativeSection } from './creative-section';

export function CreativeTab() {
	const allSections = useMemo( () => getCreativeSections(), [] );
	const [ query, setQuery ] = useState( '' );
	const [ selectedIdea, setSelectedIdea ] = useState< CreativeIdea | null >( null );
	const sections = useMemo( () => filterCreativeSections( allSections, query ), [ allSections, query ] );
	const resultCount = useMemo(
		() => sections.reduce( ( count, section ) => count + section.ideas.length, 0 ),
		[ sections ]
	);
	const isSearching = query.trim() !== '';

	return (
		<>
			<CreativeSearch
				value={ query }
				isSearching={ isSearching }
				onChange={ setQuery }
				resultCount={ resultCount }
			/>
			<Box sx={ { px: 2, py: 1.5 } }>
				{ sections.length === 0 ? (
					<Box sx={ { py: 4, textAlign: 'center' } }>
						<Typography variant="body2" color="text.secondary">
							{ isSearching
								? __( 'No ideas found.', 'elementor' )
								: __( 'No creative ideas available.', 'elementor' ) }
						</Typography>
					</Box>
				) : (
					sections.map( ( section ) => (
						<CreativeSection
							key={ section.id }
							forceOpen={ isSearching }
							onSelectIdea={ setSelectedIdea }
							section={ section }
						/>
					) )
				) }
			</Box>
			<CreativeIdeaDialog idea={ selectedIdea } onClose={ () => setSelectedIdea( null ) } />
		</>
	);
}