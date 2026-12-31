import * as React from 'react';
import { Box, Breadcrumbs, Link, Stack, Typography } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { type ImportStatus, type LibraryWidget } from '../types';
import { ImportButton } from './import-button';
import { RelatedWidgets } from './related-widgets';
import { ScrollArea } from './scroll-area';
import { WidgetDetails } from './widget-details';
import { WidgetGallery } from './widget-gallery';

const COLUMN_SX = { width: '100%', maxWidth: 1000, mx: 'auto' };

type WidgetPageProps = {
	widget: LibraryWidget;
	relatedWidgets: LibraryWidget[];
	importStatus: ImportStatus;
	onBack: () => void;
	onImport: () => void;
	onOpen: ( id: string ) => void;
};

export function WidgetPage( { widget, relatedWidgets, importStatus, onBack, onImport, onOpen }: WidgetPageProps ) {
	const { title, images } = widget;

	return (
		<>
			<Box sx={ { ...COLUMN_SX, pb: 2 } }>
				<Breadcrumbs aria-label={ __( 'Breadcrumb', 'elementor' ) }>
					<Link
						// eslint-disable-next-line jsx-a11y/no-autofocus -- the card that had the focus is gone once the page opens.
						autoFocus
						component="button"
						variant="body2"
						color="text.secondary"
						underline="hover"
						onClick={ onBack }
					>
						{ __( 'Widgets library', 'elementor' ) }
					</Link>
					<Typography variant="body2" color="text.primary" aria-current="page">
						{ title }
					</Typography>
				</Breadcrumbs>
				<Stack direction="row" justifyContent="space-between" alignItems="center" gap={ 2 } sx={ { mt: 2 } }>
					<Typography variant="h4" component="h2" color="text.primary">
						{ title }
					</Typography>
					<ImportButton
						status={ importStatus }
						variant="contained"
						onClick={ onImport }
						sx={ { flexShrink: 0 } }
					/>
				</Stack>
			</Box>
			<ScrollArea>
				<Stack gap={ 5 } sx={ COLUMN_SX }>
					<WidgetGallery title={ title } images={ images } />
					<WidgetDetails widget={ widget } />
				</Stack>
				{ relatedWidgets.length > 0 && (
					<Box sx={ { mt: 10 } }>
						<RelatedWidgets widgets={ relatedWidgets } onOpen={ onOpen } />
					</Box>
				) }
			</ScrollArea>
		</>
	);
}
