import * as React from 'react';
import { useId } from 'react';
import { Box, Card, CardActionArea, CardContent, Typography } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { GRID_GAP } from '../consts';
import { type LibraryWidget } from '../types';
import { WidgetCover } from './widget-cover';

const ROW_WIDTH = 1136;
const COLUMNS = 4;

type RelatedWidgetsProps = {
	widgets: LibraryWidget[];
	onOpen: ( id: string ) => void;
};

export function RelatedWidgets( { widgets, onOpen }: RelatedWidgetsProps ) {
	return (
		<Box sx={ { width: '100%', maxWidth: ROW_WIDTH, mx: 'auto' } }>
			<Typography variant="h6" component="h3" color="text.primary" sx={ { mb: 2 } }>
				{ __( 'More like this', 'elementor' ) }
			</Typography>
			<Box
				sx={ {
					display: 'grid',
					gridTemplateColumns: `repeat(${ COLUMNS }, minmax(0, 1fr))`,
					gap: `${ GRID_GAP }px`,
				} }
			>
				{ widgets.map( ( widget ) => (
					<RelatedWidget key={ widget.id } widget={ widget } onClick={ () => onOpen( widget.id ) } />
				) ) }
			</Box>
		</Box>
	);
}

function RelatedWidget( { widget, onClick }: { widget: LibraryWidget; onClick: () => void } ) {
	const titleId = useId();

	return (
		<Card variant="outlined">
			<CardActionArea aria-labelledby={ titleId } onClick={ onClick }>
				<WidgetCover widget={ widget } />
				<CardContent>
					<Typography
						id={ titleId }
						variant="subtitle1"
						component="span"
						color="text.primary"
						noWrap
						sx={ { display: 'block' } }
					>
						{ widget.title }
					</Typography>
				</CardContent>
			</CardActionArea>
		</Card>
	);
}
