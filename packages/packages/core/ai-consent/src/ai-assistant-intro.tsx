import * as React from 'react';
import { type ReactNode } from 'react';
import { AngieIcon } from '@elementor/icons';
import { Box, Fade, Stack, Typography } from '@elementor/ui';

import { AngieTopBar } from './angie-top-bar';

type AiAssistantIntroProps = {
	title: string;
	description: string;
	agreement?: ReactNode;
	error?: ReactNode;
	action: ReactNode;
	onClose?: () => void;
};

// Room for three lines of text and for the agreement row, so the action sits in the same place on every screen.
const DESCRIPTION_MIN_HEIGHT = '4.5em';
const AGREEMENT_MIN_HEIGHT = 20;

// The shared layout of the AI assistant's first-run screens (consent, connect).
export function AiAssistantIntro( { title, description, agreement, error, action, onClose }: AiAssistantIntroProps ) {
	return (
		<Fade in timeout={ 400 }>
			<Stack height="100%" bgcolor="background.paper">
				<AngieTopBar onClose={ onClose } />
				<Stack
					flex={ 1 }
					justifyContent="center"
					alignItems="center"
					textAlign="center"
					gap={ 2 }
					p={ 3 }
					sx={ { overflowY: 'auto' } }
				>
					<AngieIcon sx={ { fontSize: 36 } } />
					<Typography variant="h6" fontWeight={ 600 }>
						{ title }
					</Typography>
					<Typography variant="body2" color="text.secondary" minHeight={ DESCRIPTION_MIN_HEIGHT }>
						{ description }
					</Typography>
					<Box minHeight={ AGREEMENT_MIN_HEIGHT } display="flex" justifyContent="center">
						{ agreement }
					</Box>
					{ action }
					{ error }
				</Stack>
			</Stack>
		</Fade>
	);
}
