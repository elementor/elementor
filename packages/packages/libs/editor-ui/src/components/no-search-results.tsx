import * as React from 'react';
import { Box, Link, Stack, Typography } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

const SUBTITLE_SX = {
	'&.MuiTypography-root': { fontSize: '0.875rem', fontWeight: 500 },
};

type Props = {
	searchValue: string;
	onClear?: () => void;
};

export function NoSearchResults( { searchValue, onClear }: Props ) {
	return (
		<Stack color="text.secondary" pt={ 8 } alignItems="center" gap={ 1 } overflow="hidden">
			<Box sx={ { width: '100%' } }>
				<Typography align="center" variant="subtitle2" color="inherit" sx={ SUBTITLE_SX }>
					{ __( 'Sorry, nothing matched', 'elementor' ) }
				</Typography>
				<Typography
					variant="subtitle2"
					color="inherit"
					sx={ { ...SUBTITLE_SX, display: 'flex', width: '100%', justifyContent: 'center' } }
				>
					<span>&ldquo;</span>
					<span style={ { maxWidth: '80%', overflow: 'hidden', textOverflow: 'ellipsis' } }>
						{ searchValue }
					</span>
					<span>&rdquo;.</span>
				</Typography>
			</Box>
			<Typography align="center" variant="caption" color="inherit">
				{ __( 'Try something else.', 'elementor' ) }
			</Typography>
			<Typography align="center" variant="caption" color="inherit">
				<Link color="secondary" variant="caption" component="button" onClick={ onClear }>
					{ __( 'Clear & try again', 'elementor' ) }
				</Link>
			</Typography>
		</Stack>
	);
}
