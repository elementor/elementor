import * as React from 'react';
import { Button } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { useLibraryWidgets } from '../hooks/use-library-widgets';
import { LibraryBrowser } from './library-browser';
import { LibraryMessage } from './library-message';
import { LibrarySkeleton } from './library-skeleton';

export function LibraryContent() {
	const { data: widgets, isPending, refetch } = useLibraryWidgets();

	if ( isPending ) {
		return <LibrarySkeleton />;
	}

	if ( ! widgets ) {
		return (
			<LibraryMessage
				role="alert"
				title={ __( 'The library could not be loaded', 'elementor' ) }
				description={ __( 'Something went wrong while loading the widgets.', 'elementor' ) }
			>
				<Button size="small" variant="contained" color="secondary" onClick={ () => refetch() }>
					{ __( 'Try again', 'elementor' ) }
				</Button>
			</LibraryMessage>
		);
	}

	if ( ! widgets.length ) {
		return (
			<LibraryMessage
				title={ __( 'No widgets yet', 'elementor' ) }
				description={ __( 'New widgets will appear here once they are added to the library.', 'elementor' ) }
			/>
		);
	}

	return <LibraryBrowser widgets={ widgets } />;
}
