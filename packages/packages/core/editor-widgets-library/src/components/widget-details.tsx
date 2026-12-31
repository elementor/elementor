import * as React from 'react';
import { useId } from 'react';
import { Box, Chip, Divider, Stack, Typography } from '@elementor/ui';
import { __, sprintf } from '@wordpress/i18n';

import { type LibraryWidget } from '../types';
import { formatDate } from '../utils/format-date';
import { formatRequiredVersion } from '../utils/format-required-version';
import { Section } from './section';
import { WhatHappensNext } from './what-happens-next';

const TEXT_WIDTH = 570;
const LABEL_WIDTH = 200;

type WidgetDetailsProps = {
	widget: LibraryWidget;
};

export function WidgetDetails( { widget }: WidgetDetailsProps ) {
	const publishedDate = formatDate( widget.added_at );

	return (
		<Stack direction="row">
			<Stack gap={ 5 } sx={ { flex: `0 1 ${ TEXT_WIDTH }px`, mr: 5 } }>
				<Section title={ __( 'Description', 'elementor' ) }>
					<Typography variant="body2" color="text.primary" sx={ { whiteSpace: 'pre-wrap' } }>
						{ widget.description }
					</Typography>
				</Section>
				{ publishedDate && (
					<Section title={ __( 'Details', 'elementor' ) }>
						<DetailRow label={ __( 'Published', 'elementor' ) } value={ publishedDate } />
					</Section>
				) }
				<Section title={ __( 'Compatibility', 'elementor' ) }>
					<DetailRow
						label={ __( 'Elementor version', 'elementor' ) }
						value={ sprintf(
							/* translators: %s: Elementor version number. */
							__( '%s or newer', 'elementor' ),
							formatRequiredVersion( widget.required_version )
						) }
					/>
				</Section>
				<Section title={ __( 'Category', 'elementor' ) }>
					<Stack direction="row" flexWrap="wrap" gap={ 1 } sx={ { pt: 1 } }>
						{ widget.categories.map( ( category ) => (
							<Chip key={ category } size="small" label={ category } />
						) ) }
					</Stack>
				</Section>
			</Stack>
			<Divider orientation="vertical" flexItem />
			<Box sx={ { flex: 1, minWidth: 240, pl: 6 } }>
				<WhatHappensNext />
			</Box>
		</Stack>
	);
}

function DetailRow( { label, value }: { label: string; value: string } ) {
	const labelId = useId();

	return (
		<Stack component="dl" direction="row" sx={ { m: 0, py: 1 } }>
			<Typography
				id={ labelId }
				component="dt"
				variant="subtitle2"
				color="text.primary"
				sx={ { width: LABEL_WIDTH } }
			>
				{ label }
			</Typography>
			<Typography
				component="dd"
				variant="body2"
				color="text.secondary"
				aria-labelledby={ labelId }
				sx={ { m: 0 } }
			>
				{ value }
			</Typography>
		</Stack>
	);
}
