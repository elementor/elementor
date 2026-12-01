import * as React from 'react';
import { Box, ButtonBase, Image, Typography } from '@elementor/ui';

import { type CreativeIdea } from '../types/creative-idea';

const PREVIEW_HEIGHT = 88;

type CreativeIdeaCardProps = {
	idea: CreativeIdea;
	onSelect: ( idea: CreativeIdea ) => void;
};

export function CreativeIdeaCard( { idea, onSelect }: CreativeIdeaCardProps ) {
	return (
		<ButtonBase
			onClick={ () => onSelect( idea ) }
			sx={ {
				width: '100%',
				display: 'block',
				textAlign: 'start',
				borderRadius: 1,
				overflow: 'hidden',
				border: 1,
				borderColor: 'divider',
				'&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main' },
			} }
		>
			<Box
				sx={ {
					height: PREVIEW_HEIGHT,
					bgcolor: 'action.hover',
					display: 'flex',
					alignItems: 'center',
					justifyContent: 'center',
					overflow: 'hidden',
				} }
			>
				<Image alt="" src={ idea.previewUrl } sx={ { width: '100%', height: '100%', objectFit: 'cover' } } />
			</Box>
			<Box sx={ { px: 1, py: 1 } }>
				<Typography variant="caption" fontWeight={ 600 } component="span" sx={ { display: 'block' } }>
					{ idea.title }
				</Typography>
			</Box>
		</ButtonBase>
	);
}
