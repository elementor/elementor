import * as React from 'react';
import { Box, ButtonBase, Image, Stack, Typography } from '@elementor/ui';

import { type CreativeIdea } from '../types/creative-idea';

const PREVIEW_HEIGHT = 120;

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
				<Image
					alt=""
					src={ idea.previewUrl }
					sx={ { width: '100%', height: '100%', objectFit: 'cover' } }
				/>
			</Box>
			<Stack sx={ { px: 1.5, py: 1.25 } } spacing={ 0.25 }>
				<Typography variant="subtitle2" fontWeight={ 600 }>
					{ idea.title }
				</Typography>
			</Stack>
		</ButtonBase>
	);
}