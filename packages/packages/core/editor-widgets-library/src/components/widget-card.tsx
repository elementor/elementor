import * as React from 'react';
import { useId } from 'react';
import { Card, CardActionArea, CardActions, CardContent, Stack, Typography } from '@elementor/ui';

import { type ImportStatus, type LibraryWidget } from '../types';
import { ImportButton } from './import-button';
import { WidgetCover } from './widget-cover';

const DESCRIPTION_MAX_LINES = 2;

const CLAMPED_DESCRIPTION_SX = {
	display: '-webkit-box',
	WebkitLineClamp: DESCRIPTION_MAX_LINES,
	WebkitBoxOrient: 'vertical',
	minHeight: `${ DESCRIPTION_MAX_LINES }lh`,
	overflow: 'hidden',
};

type WidgetCardProps = {
	widget: LibraryWidget;
	importStatus: ImportStatus;
	shouldFocus: boolean;
	onClick: () => void;
	onImport: () => void;
};

export function WidgetCard( { widget, importStatus, shouldFocus, onClick, onImport }: WidgetCardProps ) {
	const titleId = useId();
	const descriptionId = useId();
	const importId = useId();
	const { title, description } = widget;

	return (
		<Card variant="outlined" sx={ { display: 'flex', flexDirection: 'column' } }>
			<CardActionArea
				// eslint-disable-next-line jsx-a11y/no-autofocus -- returns the focus to the card its page was opened from.
				autoFocus={ shouldFocus }
				aria-labelledby={ titleId }
				aria-describedby={ descriptionId }
				onClick={ onClick }
				sx={ {
					flexGrow: 1,
					display: 'flex',
					flexDirection: 'column',
					alignItems: 'stretch',
					justifyContent: 'flex-start',
				} }
			>
				<WidgetCover widget={ widget } />
				<CardContent component={ Stack } gap={ 1 } alignItems="flex-start" sx={ { pb: 0 } }>
					<Typography
						id={ titleId }
						variant="subtitle1"
						component="span"
						color="text.primary"
						noWrap
						sx={ { maxWidth: '100%' } }
					>
						{ title }
					</Typography>
					<Typography
						id={ descriptionId }
						variant="body2"
						component="span"
						color="text.secondary"
						sx={ CLAMPED_DESCRIPTION_SX }
					>
						{ description }
					</Typography>
				</CardContent>
			</CardActionArea>
			<CardActions sx={ { p: 2 } }>
				<ImportButton
					id={ importId }
					status={ importStatus }
					fullWidth
					variant="outlined"
					aria-labelledby={ `${ importId } ${ titleId }` }
					onClick={ onImport }
				/>
			</CardActions>
		</Card>
	);
}
