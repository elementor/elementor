import * as React from 'react';
import { Box, Typography } from '@elementor/ui';

export function Section( { title, children }: React.PropsWithChildren< { title: string } > ) {
	return (
		<Box>
			<Typography variant="overline" component="h3" color="text.secondary">
				{ title }
			</Typography>
			{ children }
		</Box>
	);
}
