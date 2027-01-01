import * as React from 'react';
import { Box, Stack, Typography } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { Section } from './section';

const STEP_NUMBER = 1;
const STEP_ICON_SIZE = 24;

export function WhatHappensNext() {
	return (
		<Section title={ __( 'What happens next', 'elementor' ) }>
			<Stack direction="row" gap={ 1 } sx={ { mt: 1 } }>
				<Box
					aria-hidden="true"
					sx={ {
						display: 'grid',
						placeItems: 'center',
						flexShrink: 0,
						width: STEP_ICON_SIZE,
						height: STEP_ICON_SIZE,
						border: 1,
						borderColor: 'divider',
						borderRadius: '50%',
						bgcolor: 'background.paper',
						color: 'text.secondary',
						typography: 'caption',
					} }
				>
					{ STEP_NUMBER }
				</Box>
				<Box>
					<Typography variant="subtitle2" component="p" color="text.primary" sx={ { lineHeight: '24px' } }>
						{ __( 'Widget saved to My widgets', 'elementor' ) }
					</Typography>
					<Typography variant="caption" component="p" color="text.secondary">
						{ __( 'Drag it from the My widgets panel onto any page to use it.', 'elementor' ) }
					</Typography>
				</Box>
			</Stack>
		</Section>
	);
}
