import * as React from 'react';
import { useId, useState } from 'react';
import { ChevronDownIcon } from '@elementor/icons';
import { Box, ButtonBase, Collapse, Typography } from '@elementor/ui';

import { CREATIVE_CARDS_PER_ROW } from '../consts/creative-catalog';
import { type CreativeIdea, type CreativeSection as CreativeSectionData } from '../types/creative-idea';
import { CreativeIdeaCard } from './creative-idea-card';

type CreativeSectionProps = {
	forceOpen?: boolean;
	onSelectIdea: ( idea: CreativeIdea ) => void;
	section: CreativeSectionData;
};

export function CreativeSection( { section, forceOpen = false, onSelectIdea }: CreativeSectionProps ) {
	const [ isExpanded, setIsExpanded ] = useState( true );
	const isOpen = isExpanded || forceOpen;
	const contentId = useId();

	return (
		<Box>
			<ButtonBase
				aria-controls={ contentId }
				aria-expanded={ isOpen }
				data-creative-section-header
				onClick={ () => setIsExpanded( ( expanded ) => ! expanded ) }
				sx={ {
					width: '100%',
					justifyContent: 'space-between',
					py: 1,
					'&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main' },
				} }
			>
				<Typography variant="subtitle2" fontWeight={ 700 }>
					{ section.title }
				</Typography>
				<ChevronDownIcon
					fontSize="tiny"
					sx={ {
						transform: isOpen ? 'none' : 'rotate(-90deg)',
						'.rtl &': { transform: isOpen ? 'none' : 'rotate(90deg)' },
					} }
				/>
			</ButtonBase>
			<Collapse in={ isOpen } id={ contentId } unmountOnExit>
				<Box
					sx={ {
						display: 'grid',
						gridTemplateColumns: `repeat(${ CREATIVE_CARDS_PER_ROW }, minmax(0, 1fr))`,
						gap: 1,
						pb: 2,
					} }
				>
					{ section.ideas.map( ( idea ) => (
						<CreativeIdeaCard key={ idea.id } idea={ idea } onSelect={ onSelectIdea } />
					) ) }
				</Box>
			</Collapse>
		</Box>
	);
}