import * as React from 'react';
import { useId } from 'react';
import { Box, Stack, Typography } from '@elementor/ui';
import { __, sprintf } from '@wordpress/i18n';

import { type LibraryWidget } from '../types';
import { formatDate } from '../utils/format-date';
import { formatRequiredVersion } from '../utils/format-required-version';

const TEXT_MAX_WIDTH = 590;
const LABEL_WIDTH = 200;

type WidgetDetailsProps = {
	widget: LibraryWidget;
};

export function WidgetDetails( { widget }: WidgetDetailsProps ) {
	const publishedDate = formatDate( widget.added_at );

	return (
		<Stack gap={ 5 } sx={ { maxWidth: TEXT_MAX_WIDTH } }>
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
		</Stack>
	);
}

function Section( { title, children }: React.PropsWithChildren< { title: string } > ) {
	return (
		<Box>
			<Typography variant="overline" component="h3" color="text.secondary">
				{ title }
			</Typography>
			{ children }
		</Box>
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
