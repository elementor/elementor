import * as React from 'react';
import { Stack, Typography } from '@elementor/ui';

type LibraryMessageProps = React.PropsWithChildren< {
	title: string;
	description: string;
	role?: 'alert' | 'status';
} >;

export function LibraryMessage( { title, description, role, children }: LibraryMessageProps ) {
	return (
		<Stack role={ role } alignItems="center" textAlign="center" gap={ 2 } sx={ { px: 3, py: 6 } }>
			<Typography variant="h6" component="p" color="text.primary">
				{ title }
			</Typography>
			<Typography variant="body2" color="text.secondary">
				{ description }
			</Typography>
			{ children }
		</Stack>
	);
}
