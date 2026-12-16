import * as React from 'react';
import { useCallback } from 'react';
import { useSuppressedMessage } from '@elementor/editor-current-user';
import { notify } from '@elementor/editor-notifications';
import { Link } from '@elementor/ui';
import { __ } from '@wordpress/i18n';

const MESSAGE_KEY = 'editor_experience_opt_in';
const FEATURES_TAB_HASH = '#tab-experiments';

export const useEditorExperienceSuppressedMessage = () => {
	const [ suppressed, setSuppressMessage ] = useSuppressedMessage( MESSAGE_KEY );

	const dismiss = useCallback( () => {
		if ( suppressed ) {
			return;
		}

		setSuppressMessage();
		notify( {
			type: 'default',
			id: MESSAGE_KEY,
			message: (
				<>
					{ __( 'You can enable the new Editor experience anytime in', 'elementor' ) }{ ' ' }
					<Link
						href={ ( window.elementor?.config?.settings_page_link ?? '' ) + FEATURES_TAB_HASH }
						target="_blank"
						rel="noopener noreferrer"
						color="inherit"
						underline="always"
					>
						{ __( 'Elementor Features', 'elementor' ) }
					</Link>
					.
				</>
			),
		} );
	}, [ suppressed, setSuppressMessage ] );

	return [ suppressed, dismiss ] as const;
};
