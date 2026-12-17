import * as React from 'react';
import { Stack, Typography } from '@elementor/ui';

export type SiteContentEmptyStateProps = {
	action?: React.ReactNode;
	description: string;
	icon: React.ReactNode;
	title: string;
};

export function SiteContentEmptyState( { action, description, icon, title }: SiteContentEmptyStateProps ) {
	return (
		<Stack
			alignItems="center"
			gap={ 1 }
			justifyContent="flex-start"
			sx={ { color: 'text.secondary', p: 2.5, pt: 8, pb: 5.5, width: '100%' } }
		>
			{ icon }

			<Typography align="center" color="text.secondary" variant="subtitle2">
				{ title }
			</Typography>

			<Typography align="center" maxWidth="240px" variant="caption">
				{ description }
			</Typography>

			{ action }
		</Stack>
	);
}
