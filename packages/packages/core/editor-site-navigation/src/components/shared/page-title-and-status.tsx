import * as React from 'react';
import { Box, Chip, type ChipProps, Typography } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { useReverseHtmlEntities } from '../../hooks/use-reverse-html-entities';
import { contentPanelListRowTitleSx } from '../panel/content-panel-chrome';

type StatusChipConfig = {
	color: ChipProps[ 'color' ];
	label: string;
};

function humanizeStatusSlug( status: string ): string {
	return status.replace( /[-_]+/g, ' ' ).trim();
}

const statusChipConfig: Record< string, StatusChipConfig > = {
	draft: {
		color: 'default',
		label: __( 'Draft', 'elementor' ),
	},
	future: {
		color: 'default',
		label: __( 'Scheduled', 'elementor' ),
	},
	pending: {
		color: 'warning',
		label: __( 'Pending Review', 'elementor' ),
	},
	private: {
		color: 'default',
		label: __( 'Private', 'elementor' ),
	},
	trash: {
		color: 'default',
		label: __( 'Trash', 'elementor' ),
	},
};

export function getStatusChipConfig( status: string ): StatusChipConfig {
	const known = statusChipConfig[ status ];

	if ( known ) {
		return known;
	}

	return {
		color: 'default',
		label: humanizeStatusSlug( status ),
	};
}

function isKnownPanelStatus( status: string ): boolean {
	return status in statusChipConfig;
}

const PageStatus = ( { status }: { status: string } ) => {
	if ( 'publish' === status ) {
		return null;
	}

	const { color, label } = getStatusChipConfig( status );
	const isKnownStatus = isKnownPanelStatus( status );

	return (
		<Chip
			color={ color }
			component="span"
			label={ label }
			size="tiny"
			sx={ {
				flexShrink: isKnownStatus ? 0 : 1,
				maxWidth: isKnownStatus ? undefined : '45%',
				minWidth: 0,
				ml: 0.5,
				'& .MuiChip-label': {
					overflow: 'hidden',
					textOverflow: 'ellipsis',
					whiteSpace: 'nowrap',
				},
			} }
			title={ label }
			variant="standard"
		/>
	);
};

const PageTitle = ( { status, title }: { status: string; title: string } ) => {
	const modifiedTitle = useReverseHtmlEntities( title );
	const titleColor = 'trash' === status ? 'text.disabled' : 'text.secondary';

	return (
		<Typography
			component="span"
			variant="body2"
			color={ titleColor }
			noWrap
			sx={ {
				...contentPanelListRowTitleSx,
				flexBasis: 'auto',
				flexShrink: 1,
				minWidth: 0,
				overflow: 'hidden',
				textOverflow: 'ellipsis',
			} }
		>
			{ modifiedTitle }
		</Typography>
	);
};

export default function PageTitleAndStatus( { title, status }: { title: string; status: string } ) {
	return (
		<Box alignItems="center" display="flex" minWidth={ 0 } sx={ { overflow: 'hidden' } }>
			<PageTitle status={ status } title={ title } />
			<PageStatus status={ status } />
		</Box>
	);
}
