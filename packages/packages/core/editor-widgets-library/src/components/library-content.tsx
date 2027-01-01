import * as React from 'react';
import { Button } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

import { useLibraryWidgets } from '../hooks/use-library-widgets';
import { LibraryBrowser } from './library-browser';
import { LibraryConsent } from './library-consent';
import { LibraryLayout } from './library-layout';
import { LibraryMessage } from './library-message';
import { LibrarySkeleton } from './library-skeleton';

export function LibraryContent() {
	const { data: widgets, isPending, isConsentRequired, reload, retry } = useLibraryWidgets();

	if ( isPending ) {
		return <LibrarySkeleton />;
	}

	if ( isConsentRequired ) {
		return (
			<LibraryLayout>
				<LibraryConsent onAgree={ reload } />
			</LibraryLayout>
		);
	}

	if ( ! widgets ) {
		return (
			<LibraryLayout>
				<LibraryMessage
					role="alert"
					title={ __( 'The library could not be loaded', 'elementor' ) }
					description={ __( 'Something went wrong while loading the widgets.', 'elementor' ) }
				>
					<Button size="small" variant="contained" color="secondary" onClick={ retry }>
						{ __( 'Try again', 'elementor' ) }
					</Button>
				</LibraryMessage>
			</LibraryLayout>
		);
	}

	if ( ! widgets.length ) {
		return (
			<LibraryLayout>
				<LibraryMessage
					title={ __( 'No widgets yet', 'elementor' ) }
					description={ __(
						'New widgets will appear here once they are added to the library.',
						'elementor'
					) }
				/>
			</LibraryLayout>
		);
	}

	return <LibraryBrowser widgets={ widgets } />;
}
