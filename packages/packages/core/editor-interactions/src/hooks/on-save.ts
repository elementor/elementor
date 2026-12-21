import { notify } from '@elementor/editor-notifications';
import { registerDataHook } from '@elementor/editor-v1-adapters';
import { _n, sprintf } from '@wordpress/i18n';

const CODE_EFFECTS_STRIPPED_NOTIFICATION_ID = 'code-effects-stripped-on-save';

type SaveResult = {
	data?: {
		code_effects_stripped?: number;
	};
};

export function initWarnOnCodeEffectsStripped() {
	registerDataHook< Record< string, unknown >, SaveResult >( 'after', 'document/save/save', ( _args, result ) => {
		const strippedCount = result?.data?.code_effects_stripped ?? 0;

		if ( strippedCount <= 0 ) {
			return;
		}

		notify( {
			type: 'warning',
			id: CODE_EFFECTS_STRIPPED_NOTIFICATION_ID,
			message: sprintf(
				/* translators: %d: number of removed code interactions */
				_n(
					'1 code interaction was removed because you do not have permission to save custom code.',
					'%d code interactions were removed because you do not have permission to save custom code.',
					strippedCount,
					'elementor'
				),
				strippedCount
			),
		} );
	} );
}
